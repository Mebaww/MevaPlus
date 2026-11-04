"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";
import { useSocket } from "@/hooks/use-socket";
import KitchenSkeleton from "@/components/kitchen/kitchenSkeleton";
import { Button } from "@/components/ui/button";
import { Inbox, Monitor, Settings, UtensilsCrossed } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import { WorkspaceNavigator } from "@/components/shared/WorkspaceNavigator";
import { useSetupStatus } from "@/hooks/use-setup-status";
import Link from "next/link";
import { api } from "@/lib/api-client";
import type { KitchenOrdersResponse } from "@/types/api-contracts";
import { OrderSummary } from "@/types/pos";
import type { OrderEventPayload } from "@/types/socket";

type KitchenStatus = "ordered" | "preparing" | "ready";

const COLUMNS: ReadonlyArray<{
  status: KitchenStatus;
  label: string;
  hint: string;
  empty: string;
}> = [
  {
    status: "ordered",
    label: "New",
    hint: "Just came in",
    empty: "No new tickets.",
  },
  {
    status: "preparing",
    label: "Preparing",
    hint: "On the line",
    empty: "Nothing on the line.",
  },
  {
    status: "ready",
    label: "Ready",
    hint: "Awaiting pickup",
    empty: "No tickets waiting for pickup.",
  },
];

const toTimestamp = (value: string | Date) => new Date(value).getTime() || 0;

export default function KitchenClientPage() {
  const { data: session, status } = useSession();
  const restaurantId = session?.user?.restaurantId;

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const { socket, isConnected, connectionEpoch } = useSocket(restaurantId);
  const { counts: setupCounts, loading: setupLoading } = useSetupStatus(
    status === "authenticated" && Boolean(restaurantId)
  );

  // Fetch orders (API should already exclude cancelled/served)
  const fetchOrders = useCallback(
    async (options?: { silent?: boolean }) => {
      if (status !== "authenticated" || !restaurantId) return;

      if (!options?.silent) setLoading(true);
      try {
        const orders = await api.get<KitchenOrdersResponse>(
          "/api/kitchen"
        );
        setOrders(orders || []);
      } catch (err) {
        console.error("Failed to fetch kitchen orders", err);
        setOrders([]);
      } finally {
        if (!options?.silent) setLoading(false);
      }
    },
    [status, restaurantId]
  );

  // Update order state
  const handleOrderUpdate = useCallback((payload: OrderEventPayload) => {
    const updatedOrder = payload.order;
    if (!updatedOrder) return;

    // Remove if order is cancelled or served
    if (["cancelled", "served"].includes(updatedOrder.status)) {
      setOrders((prevOrders) =>
        prevOrders.filter((order) => order.id !== updatedOrder.id)
      );
      return;
    }

    // Otherwise, update or add order
    setOrders((prevOrders) => {
      const orderIndex = prevOrders.findIndex(
        (order) => order.id === updatedOrder.id
      );
      if (orderIndex > -1) {
        const newOrders = [...prevOrders];
        newOrders[orderIndex] = updatedOrder;
        return newOrders;
      }
      return [...prevOrders, updatedOrder];
    });
  }, []);

  // The card already got the authoritative response, so move the ticket
  // between columns immediately instead of waiting for the socket round-trip.
  const handleCardUpdated = useCallback((updatedOrder: OrderSummary) => {
    setOrders((prevOrders) => {
      if (!prevOrders.some((order) => order.id === updatedOrder.id)) {
        return [updatedOrder, ...prevOrders];
      }
      return prevOrders.map((order) =>
        order.id === updatedOrder.id ? updatedOrder : order
      );
    });
  }, []);

  // Initial fetch
  useEffect(() => {
    if (status === "authenticated" && restaurantId) {
      fetchOrders();
    }
  }, [status, restaurantId, fetchOrders]);

  // Missed events during a disconnect are recovered with one quiet refetch.
  useEffect(() => {
    if (connectionEpoch > 0) {
      void fetchOrders({ silent: true });
    }
  }, [connectionEpoch, fetchOrders]);

  // Socket listeners
  useEffect(() => {
    if (!socket || !isConnected) return;

    socket.on("order-status-update", handleOrderUpdate);
    socket.on("order-placed", handleOrderUpdate);
    socket.on("order-served", handleOrderUpdate);
    socket.on("order-cancelled", handleOrderUpdate);

    return () => {
      socket.off("order-status-update", handleOrderUpdate);
      socket.off("order-placed", handleOrderUpdate);
      socket.off("order-served", handleOrderUpdate);
      socket.off("order-cancelled", handleOrderUpdate);
    };
  }, [socket, isConnected, handleOrderUpdate]);

  // Group by column, oldest ticket first so the queue is worked in order.
  const grouped = useMemo(() => {
    const buckets: Record<KitchenStatus, OrderSummary[]> = {
      ordered: [],
      preparing: [],
      ready: [],
    };

    for (const order of orders) {
      if (order.status in buckets) {
        buckets[order.status as KitchenStatus].push(order);
      }
    }

    for (const bucket of Object.values(buckets)) {
      bucket.sort((a, b) => toTimestamp(a.createdAt) - toTimestamp(b.createdAt));
    }

    return buckets;
  }, [orders]);

  const activeTicketCount = useMemo(
    () =>
      orders.filter((order) =>
        ["ordered", "preparing", "ready"].includes(order.status)
      ).length,
    [orders]
  );

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  if (loading || status === "loading" || setupLoading) {
    return <KitchenSkeleton />;
  }

  const hasDishes = !setupCounts || setupCounts.dishes > 0;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-background px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? "bg-primary" : "bg-destructive"
              }`}
              aria-hidden="true"
            />
            <span className="text-sm text-muted-foreground">
              {isConnected ? "Online" : "Offline"}
            </span>
          </span>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {activeTicketCount} active{" "}
            {activeTicketCount === 1 ? "ticket" : "tickets"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <WorkspaceNavigator />
          <ModeToggle />
          <Link href="/kitchen/settings">
            <Button variant="ghost" size="icon" aria-label="Kitchen settings">
              <Settings className="h-5 w-5" />
            </Button>
          </Link>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
          >
            <Monitor className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {!isConnected && (
        <div
          role="alert"
          className="border-b bg-muted px-4 py-2 text-xs font-medium text-foreground"
        >
          Offline — ticket updates can&apos;t be saved until the connection
          returns. The board will refresh automatically.
        </div>
      )}

      {/* Orders grid */}
      {hasDishes ? (
        <div className="grid flex-1 grid-cols-1 gap-4 p-4 md:grid-cols-3">
          {COLUMNS.map((column) => {
            const columnOrders = grouped[column.status];
            const count = columnOrders.length;

            return (
              <section
                key={column.status}
                aria-label={`${column.label} orders`}
                className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card"
              >
                <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                  <div className="leading-tight">
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-card-foreground">
                      {column.label}
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                      {column.hint}
                    </p>
                  </div>
                  <span
                    className="text-sm font-semibold tabular-nums text-muted-foreground"
                    aria-label={`${count} ${count === 1 ? "ticket" : "tickets"}`}
                  >
                    {count}
                  </span>
                </div>

                <div className="max-h-[calc(100vh-200px)] flex-1 space-y-3 overflow-y-auto bg-background/60 p-3 print:max-h-none">
                  {count > 0 ? (
                    columnOrders.map((order) => (
                      <KitchenOrderCard
                        key={order.id}
                        order={order}
                        onOrderUpdated={handleCardUpdated}
                      />
                    ))
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
                      <Inbox
                        className="h-6 w-6 opacity-40"
                        aria-hidden="true"
                      />
                      {column.empty}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center p-4 md:p-6">
          <SetupEmptyState
            icon={UtensilsCrossed}
            title="No dishes configured yet"
            description="Kitchen tickets only appear once dishes exist. Ask your admin or manager to add dishes from the dashboard."
            hint="New orders will drop into the New column automatically as soon as the menu is ready."
            className="w-full max-w-xl"
          />
        </div>
      )}
    </div>
  );
}
