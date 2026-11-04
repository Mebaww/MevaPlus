"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModeToggle } from "@/components/mode-toggle";
import CashierCard from "@/components/cashier/CashierCard";
import CashierManagementCard from "@/components/cashier/CashierManagement";
import toast from "react-hot-toast";
import CashierSkeleton from "@/components/cashier/cashierSkeleton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { HandPlatter, Settings, Wallet } from "lucide-react";
import PaymentVerifier from "@/components/cashier/PaymentVerify";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import { WorkspaceNavigator } from "@/components/shared/WorkspaceNavigator";
import { useSetupStatus } from "@/hooks/use-setup-status";
import type {
  ApproveVisitPaymentResponse,
  CancelOrderRequest,
  CancelOrderResponse,
  CashierVisitsResponse,
  CompleteVisitRequest,
  CompleteVisitResponse,
  ManageOrderRequest,
  ManageOrderResponse,
} from "@/types/api-contracts";
import { OrderStatus, OrderSummary, PaymentType, VisitSummary } from "@/types/pos";
import type {
  OrderCancelledPayload,
  OrderEventPayload,
  VisitPayload,
} from "@/types/socket";

export default function CashierClient() {
  // --- Session & Socket ---
  const { data: session, status } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected, connectionEpoch } = useSocket(restaurantId);
  const { counts: setupCounts, loading: setupLoading } = useSetupStatus(
    status === "authenticated" && Boolean(restaurantId)
  );

  // --- Local State ---
  const [allVisits, setAllVisits] = useState<VisitSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // --- Helper functions ---
  const areAllOrdersServed = useCallback((visit: VisitSummary) => {
    const activeOrders =
      visit.orders?.filter((order) => order.status !== "cancelled") || [];
    return (
      activeOrders.length > 0 &&
      activeOrders.every(
        (order) => order.status === "served" || order.status === "completed"
      )
    );
  }, []);

  const shouldBeInBilling = useCallback(
    (visit: VisitSummary) => {
      return visit.status === "billing" || areAllOrdersServed(visit);
    },
    [areAllOrdersServed]
  );

  // Billing is derived from the single visit list. Keeping a second copy in
  // state let a visit stay in billing after a new order reopened it.
  const billingVisits = useMemo(
    () =>
      allVisits.filter(
        (visit) =>
          visit.status !== "paid" &&
          visit.status !== "closed" &&
          shouldBeInBilling(visit)
      ),
    [allVisits, shouldBeInBilling]
  );

  // --- Remove cancelled order from visits ---
  const removeCancelledOrder = useCallback((orderId: number) => {
    setAllVisits((prev) =>
      prev
        .map((visit) => ({
          ...visit,
          orders: visit.orders?.filter((order) => order.id !== orderId) || [],
        }))
        .filter((visit) => (visit.orders?.length || 0) > 0)
    );
  }, []);

  // --- Merge order into existing visit or create new visit ---
  const mergeOrderIntoVisits = useCallback(
    (order: OrderSummary, currentVisits: VisitSummary[]): VisitSummary[] => {
      const visitId = order.visitId || order.visit?.id;
      if (!visitId) return currentVisits;

      const existingVisitIndex = currentVisits.findIndex((v) => v.id === visitId);

      // A visit is `billing` only once every live order is served. Deriving it
      // here keeps the billing tab correct when an add-on reopens a visit.
      const deriveStatus = (
        visit: VisitSummary,
        orders: OrderSummary[]
      ): VisitSummary["status"] => {
        if (visit.status === "paid" || visit.status === "closed") {
          return visit.status;
        }
        const liveOrders = orders.filter((entry) => entry.status !== "cancelled");
        const allServed =
          liveOrders.length > 0 &&
          liveOrders.every(
            (entry) =>
              entry.status === "served" || entry.status === "completed"
          );
        return allServed ? "billing" : "active";
      };

      if (existingVisitIndex >= 0) {
        return currentVisits.map((visit, index) => {
          if (index !== existingVisitIndex) return visit;

          const orderExists = visit.orders?.some((o) => o.id === order.id);
          const orders = orderExists
            ? visit.orders.map((o) => (o.id === order.id ? order : o))
            : [...(visit.orders || []), order];

          return {
            ...visit,
            orders,
            status: deriveStatus(visit, orders),
            // Mirror the table board: a live line reopens an ended visit, while
            // paid/closed visits stay terminal.
            endedAt:
              visit.status === "paid" || visit.status === "closed"
                ? visit.endedAt
                : null,
            table: order.table || visit.table,
            user: order.user || visit.user,
          };
        });
      }

      const nextStatus: VisitSummary["status"] =
        order.status === "served" || order.status === "completed"
          ? "billing"
          : "active";

      return [
        ...currentVisits,
        {
          id: visitId,
          restaurantId: order.restaurantId,
          status: nextStatus,
          tableId: order.tableId ?? null,
          table: order.table,
          user: order.user,
          orders: [order],
          endedAt: null,
        },
      ];
    },
    []
  );

  // --- Fetch visits from backend ---
  const fetchAllOrders = useCallback(async (options?: { silent?: boolean }) => {
    if (!restaurantId || status !== "authenticated") return;
    if (!options?.silent) setLoading(true);
    try {
      const data = await api.get<CashierVisitsResponse>("/api/cashier/");

      const allVisitsData = [
        ...(data.billingVisits || []),
        ...(data.ongoingVisits || []),
      ];

      setAllVisits(allVisitsData);
    } catch (err) {
      console.error("Failed to fetch orders", err);
      toast.error("Failed to load visits");
    } finally {
      if (!options?.silent) setLoading(false);
    }
  }, [restaurantId, status]);

  // --- Update order status ---
  const onUpdateStatus = useCallback(
    async (orderId: number, newStatus: OrderStatus, visitId: number) => {
      try {
        if (newStatus === "cancelled") {
          // Handle cancellation separately
          await api.post<CancelOrderResponse, CancelOrderRequest>(
            "/api/order/cancel",
            { orderId }
          );

          // Remove the cancelled order from state
          removeCancelledOrder(orderId);
        } else {
          // Handle other status updates
          const updatedOrder = await api.patch<ManageOrderResponse, ManageOrderRequest>(
            `/api/cashier/manage/order`,
            {
              orderId,
              visitId,
              newStatus,
            }
          );

          if (updatedOrder) {
            // Update the order in state
            setAllVisits((prev) => mergeOrderIntoVisits(updatedOrder, prev));
          }
        }
      } catch (err) {
        console.error("Error updating order status:", err);
        toast.error(getApiErrorMessage(err, "Failed to update order status"));
        fetchAllOrders(); // Re-fetch to ensure state consistency
      }
    },
    [fetchAllOrders, removeCancelledOrder, mergeOrderIntoVisits]
  );

  // --- Approve a billing visit (mark as paid) ---
  const onMarkAsPaid = async (
    visit: VisitSummary,
    paymentType: PaymentType,
    verificationId?: number | string | null
  ) => {
    if (!visit?.id) return;
    try {
      const data = await api.patch<
        ApproveVisitPaymentResponse,
        { paymentType: PaymentType; verificationId?: number | string | null }
      >(`/api/order/approve/cashier/${visit.id}`, { paymentType, verificationId });
      if (data?.visit) {
        // Delivery visits close in the same transaction. Remove them instead
        // of leaving a terminal row in the management tab.
        if (data.visit.status === "closed") {
          setAllVisits((prev) => prev.filter((v) => v.id !== visit.id));
        } else {
          // The derived billing list drops the visit as soon as it is paid,
          // while management keeps it until the table is released.
          setAllVisits((prev) =>
            prev.map((v) => (v.id === visit.id && data.visit ? data.visit : v))
          );
        }
      } else {
        toast.error("Failed to mark visit as paid");
      }
    } catch (err) {
      console.error("Error marking visit as paid:", err);
      toast.error(getApiErrorMessage(err, "Failed to mark visit as paid"));
    }
  };

  // --- Release table after payment ---
  const handleReleaseTable = async (visit: VisitSummary) => {
    if (!visit) return;

    if (visit.status !== "paid") {
      toast.error("Visit must be paid before releasing table");
      return;
    }

    try {
      await api.post<CompleteVisitResponse, CompleteVisitRequest>(
        "/api/order/complete",
        {
          visitId: visit.id,
        }
      );

      // Remove from the visit list; billing is derived from it.
      setAllVisits((prev) => prev.filter((v) => v.id !== visit.id));
    } catch (err) {
      console.error("Release table failed", err);
      toast.error(getApiErrorMessage(err, "Failed to release table"));
    }
  };

  // --- Socket listeners for real-time updates ---
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewOrder = (payload: OrderEventPayload) => {
      const order = payload.order;
      if (!order) return;
      setAllVisits((prev) => mergeOrderIntoVisits(order, prev));
    };

    const handleOrderUpdate = (payload: OrderEventPayload) => {
      const order = payload.order;
      if (!order) return;
      // Billing/active status is derived inside the merge from the orders that
      // are actually present, so an add-on automatically moves a visit back.
      setAllVisits((prev) => mergeOrderIntoVisits(order, prev));
    };

    const handleOrderCancelled = (payload: OrderCancelledPayload) => {
      const orderId = payload.order?.id ?? payload.orderId;
      if (orderId) removeCancelledOrder(orderId);
    };

    const handleVisitPaid = (payload: VisitPayload) => {
      const visit = payload.visit;
      if (!visit?.id) return;
      const visitId = visit.id;

      if (visit.status === "closed") {
        setAllVisits((prev) => prev.filter((v) => v.id !== visitId));
        return;
      }

      setAllVisits((prev) =>
        prev.map((v) => (v.id === visitId ? { ...v, ...visit } : v))
      );
    };

    const handleVisitClosed = (payload: VisitPayload) => {
      const visit = payload.visit;
      if (!visit?.id) return;
      const visitId = visit.id;

      setAllVisits((prev) => prev.filter((v) => v.id !== visitId));
    };

    socket.on("order-placed", handleNewOrder);
    socket.on("order-status-update", handleOrderUpdate);
    socket.on("order-served", handleOrderUpdate);
    socket.on("order-cancelled", handleOrderCancelled);
    socket.on("visit-paid", handleVisitPaid);
    socket.on("visit-closed", handleVisitClosed);

    return () => {
      socket.off("order-placed", handleNewOrder);
      socket.off("order-status-update", handleOrderUpdate);
      socket.off("order-served", handleOrderUpdate);
      socket.off("order-cancelled", handleOrderCancelled);
      socket.off("visit-paid", handleVisitPaid);
      socket.off("visit-closed", handleVisitClosed);
    };
  }, [socket, isConnected, mergeOrderIntoVisits, removeCancelledOrder]);

  // --- Initial fetch ---
  useEffect(() => {
    if (status === "authenticated" && restaurantId) {
      fetchAllOrders();
      const handleOnline = () => fetchAllOrders();
      window.addEventListener("online", handleOnline);
      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, restaurantId, fetchAllOrders]);

  // --- Resynchronise after a reconnect (events may have been missed) ---
  useEffect(() => {
    if (connectionEpoch > 0) {
      void fetchAllOrders({ silent: true });
    }
  }, [connectionEpoch, fetchAllOrders]);

  // --- Loading state ---
  if (loading || status === "loading" || setupLoading) {
    return <CashierSkeleton />;
  }

  const showSetupPlaceholder = Boolean(
    setupCounts && setupCounts.dishes === 0
  );

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold text-popover-foreground">
            Cashier Panel
          </h1>
          <span
            className={`flex items-center gap-1 text-sm font-medium ${
              isConnected ? "text-green-600" : "text-red-600"
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                isConnected ? "bg-green-500" : "bg-red-500"
              }`}
            />
            {isConnected ? "Online" : "Offline"}
          </span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <WorkspaceNavigator />
          <PaymentVerifier />
          <ModeToggle />
          <Link href="/waiter">
            <Button variant="outline" className="flex items-center gap-2">
              <HandPlatter className="h-4 w-4" /> Waiter Panel
            </Button>
          </Link>
          <Link href="/cashier/settings">
            <Button variant="outline" className="flex items-center gap-2">
              <Settings className="h-4 w-4" /> Settings
            </Button>
          </Link>
        </div>
      </div>

      {showSetupPlaceholder ? (
        <SetupEmptyState
          icon={Wallet}
          title="Nothing to bill yet"
          description="Billing starts once orders exist. Ask your admin or manager to add dishes from the dashboard."
          hint="Delivery orders will appear here too — tables are only needed for dine-in service."
          className="mx-auto max-w-2xl"
        />
      ) : (
        <Tabs defaultValue="billing">
          <TabsList className="mb-4 rounded-full bg-sidebar-border p-1.5 max-w-md">
            <TabsTrigger className="rounded-full" value="billing">
              Billing ({billingVisits.length})
            </TabsTrigger>
            <TabsTrigger className="rounded-full" value="management">
              Management ({allVisits.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="billing">
            {billingVisits.length === 0 ? (
              <p className="text-muted-foreground">No billing orders.</p>
            ) : (
              <CashierCard
                visits={billingVisits}
                onApproveVisit={onMarkAsPaid}
                onCancelOrder={(orderId, statusVal, visitId) =>
                  onUpdateStatus(orderId, statusVal as OrderStatus, visitId)
                }
              />
            )}
          </TabsContent>

          <TabsContent value="management">
            {allVisits.length === 0 ? (
              <p className="text-muted-foreground">No ongoing orders.</p>
            ) : (
              <CashierManagementCard
                visits={allVisits}
                onReleaseTable={handleReleaseTable}
                onUpdateStatus={(orderId: number, statusVal: string, visitId: number) =>
                  onUpdateStatus(orderId, statusVal as OrderStatus, visitId)
                }
                onMarkAsPaid={onMarkAsPaid}
              />
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
