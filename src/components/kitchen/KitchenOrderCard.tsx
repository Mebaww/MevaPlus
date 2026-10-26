"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import toast from "react-hot-toast";
import { CheckCircle2, Clock3 } from "lucide-react";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  UpdateKitchenOrderRequest,
  UpdateKitchenOrderResponse,
} from "@/types/api-contracts";
import type { OrderStatus, OrderSummary } from "@/types/pos";

export interface KitchenOrderCardProps {
  order: OrderSummary;
  /** Lets the board move the ticket immediately, without waiting for the socket. */
  onOrderUpdated?: (order: OrderSummary) => void;
}

/** How long the "tap again" confirmation stays armed. */
const READY_CONFIRM_WINDOW_MS = 4_000;

/** Cart is prioritized over older tickets by the board, so age is the signal. */
function formatAge(minutes: number): string {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours}h ${rest}m` : `${hours}h`;
}

export function KitchenOrderCard({
  order: initialOrder,
  onOrderUpdated,
}: KitchenOrderCardProps) {
  const [order, setOrder] = useState<OrderSummary>(initialOrder);
  const [loading, setLoading] = useState(false);
  const [confirmingReady, setConfirmingReady] = useState(false);
  const [now, setNow] = useState(0);

  // Sync with external changes (API fetch or socket)
  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  // A status change from anywhere (another device, waiter serving) must drop
  // any armed confirmation so the next tap cannot hit a stale action.
  useEffect(() => {
    setConfirmingReady(false);
  }, [initialOrder.status]);

  // Arm-to-confirm expires on its own, so a single accidental tap can never
  // leave the button in a "next tap marks it ready" state indefinitely.
  useEffect(() => {
    if (!confirmingReady) return;
    const timer = setTimeout(() => setConfirmingReady(false), READY_CONFIRM_WINDOW_MS);
    return () => clearTimeout(timer);
  }, [confirmingReady]);

  // Ticking clock keeps the age badge honest on a wall-mounted screen.
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const itemCount = useMemo(
    () => order.items?.reduce((total, item) => total + (item.quantity || 1), 0) ?? 0,
    [order.items]
  );

  if (!order?.id) return null;

  const ageMinutes = now
    ? Math.max(0, Math.floor((now - new Date(order.createdAt).getTime()) / 60_000))
    : 0;

  // Age is conveyed with weight and contrast only, so the board stays calm
  // and the brand green remains the single accent.
  const isUrgent = ageMinutes >= 10;
  const isWaiting = ageMinutes >= 5;

  const ageClass = isUrgent
    ? "bg-foreground text-background"
    : isWaiting
      ? "bg-muted text-foreground"
      : "text-muted-foreground";

  const updateStatus = async (nextStatus: OrderStatus) => {
    if (loading) return;

    const previousOrder = order;
    setConfirmingReady(false);
    setLoading(true);
    setOrder((prev) => ({ ...prev, status: nextStatus }));

    try {
      const updatedOrder = await api.patch<
        UpdateKitchenOrderResponse,
        UpdateKitchenOrderRequest
      >(`/api/kitchen/${order.id}`, {
        status: nextStatus as UpdateKitchenOrderRequest["status"],
      });

      setOrder(updatedOrder);
      onOrderUpdated?.(updatedOrder);
      toast.success(
        nextStatus === "ready"
          ? `Order #${order.id} is ready for pickup`
          : `Order #${order.id} is being prepared`
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Update failed. Reverted."));
      setOrder(previousOrder);
    } finally {
      setLoading(false);
    }
  };

  const handleReadyPress = () => {
    if (loading) return;

    // First tap only arms the action; the second tap commits it.
    if (!confirmingReady) {
      setConfirmingReady(true);
      return;
    }

    void updateStatus("ready");
  };

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4 shadow-sm">
      {/* Header: table, ticket number, age */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="text-sm font-semibold">
              {order.table?.name || "Delivery"}
            </Badge>
            <span className="text-xs tabular-nums text-muted-foreground">
              Order #{order.id}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {order.guests} {order.guests === 1 ? "guest" : "guests"} · {itemCount}{" "}
            {itemCount === 1 ? "item" : "items"}
          </p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${ageClass}`}
          aria-label={`Waiting ${formatAge(ageMinutes)}`}
        >
          <Clock3 size={12} aria-hidden="true" />
          {formatAge(ageMinutes)}
        </span>
      </div>

      {/* Items */}
      <ul className="space-y-2 text-sm">
        {order.items?.map((item) => {
          const modifierNames = (item.modifierSelections ?? [])
            .map((selection) => selection.modifierOption?.name)
            .filter(Boolean);

          return (
            <li key={item.id} className="border-b pb-2 last:border-0">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 font-semibold leading-snug">
                  {item.dish?.name || item.name}
                </div>
                <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-bold tabular-nums">
                  ×{item.quantity}
                </span>
              </div>

              {item.note && (
                <div className="mt-1 rounded-md bg-muted px-2 py-1 text-xs font-medium text-foreground">
                  <span className="font-semibold">Note:</span> {item.note}
                </div>
              )}

              {modifierNames.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground/70">Mods:</span>{" "}
                  {modifierNames.join(" · ")}
                </p>
              )}

              {item.addOns && item.addOns.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground/70">Add-ons:</span>{" "}
                  {item.addOns
                    .map((addOn) => `${addOn.name} ×${addOn.quantity}`)
                    .join(" · ")}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {/* Actions */}
      <div className="space-y-2 pt-1">
        {order.status === "ordered" && (
          <Button
            type="button"
            onClick={() => void updateStatus("preparing")}
            disabled={loading}
            className="h-11 w-full text-sm font-semibold"
          >
            {loading ? "Starting…" : "Start preparing"}
          </Button>
        )}

        {order.status === "preparing" && (
          <>
            <Button
              type="button"
              onClick={handleReadyPress}
              disabled={loading}
              aria-pressed={confirmingReady}
              variant={confirmingReady ? "default" : "outline"}
              className="h-11 w-full text-sm font-semibold transition"
            >
              {loading
                ? "Updating…"
                : confirmingReady
                  ? "Tap again to confirm"
                  : "Mark as ready"}
            </Button>

            {confirmingReady && (
              <button
                type="button"
                onClick={() => setConfirmingReady(false)}
                className="w-full text-center text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                Cancel
              </button>
            )}
          </>
        )}

        {order.status === "ready" && (
          <div
            className="flex items-center justify-center gap-2 rounded-lg bg-muted py-2 text-xs font-semibold text-foreground"
            role="status"
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            Ready for pickup
          </div>
        )}
      </div>
    </div>
  );
}
