"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useSocket } from "@/hooks/use-socket";
import axios from "axios";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ModeToggle } from "@/components/mode-toggle";
import CashierCard from "@/components/cashier/CashierCard";
import CashierManagementCard from "@/components/cashier/CashierManagement";
import toast from "react-hot-toast";
import CashierSkeleton from "@/components/cashier/cashierSkeleton";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { HandPlatter, Settings } from "lucide-react";
import PaymentVerifier from "@/components/cashier/PaymentVerify";
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";
import { OrderStatus, OrderSummary, PaymentType, VisitSummary } from "@/types/pos";

interface CashierVisitsData {
  billingVisits?: VisitSummary[];
  ongoingVisits?: VisitSummary[];
}

export default function CashierClient() {
  // --- Session & Socket ---
  const { data: session, status } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  // --- Local State ---
  const [billingVisits, setBillingVisits] = useState<VisitSummary[]>([]);
  const [allVisits, setAllVisits] = useState<VisitSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // --- Helper functions ---
  const areAllOrdersServed = useCallback((visit: VisitSummary) => {
    const activeOrders = visit.orders?.filter((order) => order.status !== "cancelled") || [];
    return activeOrders.length > 0 && activeOrders.every((order) => order.status === "served");
  }, []);

  const shouldBeInBilling = useCallback(
    (visit: VisitSummary) => {
      return visit.status === "billing" || areAllOrdersServed(visit);
    },
    [areAllOrdersServed]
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

    setBillingVisits((prev) =>
      prev
        .map((visit) => ({
          ...visit,
          orders: visit.orders?.filter((order) => order.id !== orderId) || [],
        }))
        .filter((visit) => (visit.orders?.length || 0) > 0)
    );
  }, []);

  // --- Merge order into existing visit or create new visit ---
  const mergeOrderIntoVisits = useCallback((order: OrderSummary, currentVisits: VisitSummary[]) => {
    const visitId = order.visitId || order.visit?.id;
    if (!visitId) return currentVisits;

    const existingVisitIndex = currentVisits.findIndex((v) => v.id === visitId);

    if (existingVisitIndex >= 0) {
      // Update existing visit
      return currentVisits.map((visit, index) => {
        if (index !== existingVisitIndex) return visit;

        // Check if order already exists in visit
        const orderExists = visit.orders?.some((o) => o.id === order.id);

        if (orderExists) {
          // Update existing order
          return {
            ...visit,
            orders: visit.orders.map((o) => (o.id === order.id ? order : o)),
            status: order.visit?.status || visit.status,
            table: order.table || visit.table,
            user: order.user || visit.user,
          };
        } else {
          // Add new order to visit
          return {
            ...visit,
            orders: [...(visit.orders || []), order],
            status: order.visit?.status || visit.status,
            table: order.table || visit.table,
            user: order.user || visit.user,
          };
        }
      });
    } else {
      // Create new visit
      return [
        ...currentVisits,
        {
          id: visitId,
          restaurantId: order.restaurantId,
          status: order.visit?.status || "active",
          table: order.table,
          user: order.user,
          orders: [order],
        },
      ];
    }
  }, []);

  // --- Fetch visits from backend ---
  const fetchAllOrders = useCallback(async () => {
    if (!restaurantId || status !== "authenticated") return;
    setLoading(true);
    try {
      const res = await axios.get("/api/cashier/");
      const data = unwrapApiData(res.data) as CashierVisitsData;

      const allVisitsData = [
        ...(data.billingVisits || []),
        ...(data.ongoingVisits || []),
      ];

      setAllVisits(allVisitsData);

      const finalBillingVisits = allVisitsData.filter(
        (visit) => shouldBeInBilling(visit) && visit.status !== "paid"
      );

      setBillingVisits(finalBillingVisits);
    } catch (err) {
      console.error("Failed to fetch orders", err);
      toast.error("Failed to load visits");
    } finally {
      setLoading(false);
    }
  }, [restaurantId, status, shouldBeInBilling]);

  // --- Update order status ---
  const onUpdateStatus = useCallback(
    async (orderId: number, newStatus: string, visitId: number) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot update orders.");
        return;
      }

      try {
        if (newStatus === "cancelled") {
          // Handle cancellation separately
          const res = await axios.post("/api/order/cancel", { orderId });
          const cancelledOrder = unwrapApiData(res.data) as OrderSummary;
          toast.success("Order cancelled successfully");

          // Remove the cancelled order from state
          removeCancelledOrder(orderId);

          // Emit socket event
          if (socket && isConnected) {
            socket.emit("order-status-update", {
              order: cancelledOrder,
              room: restaurantId,
            });
          }
        } else {
          // Handle other status updates
          const res = await axios.patch(`/api/cashier/manage/order/`, {
            orderId,
            visitId,
            newStatus,
          });
          const updatedOrder = unwrapApiData(res.data) as OrderSummary;

          // Update the order in state
          setAllVisits((prev) => mergeOrderIntoVisits(updatedOrder, prev));

          // Broadcast the update
          if (socket) {
            socket.emit("order-status-update", {
              order: updatedOrder,
              room: restaurantId,
            });
          }
        }
      } catch (err) {
        console.error("Error updating order status:", err);
        toast.error(getApiErrorMessage(err, "Failed to update order status"));
        fetchAllOrders(); // Re-fetch to ensure state consistency
      }
    },
    [socket, isConnected, restaurantId, fetchAllOrders, removeCancelledOrder, mergeOrderIntoVisits]
  );

  // --- Approve a billing visit (mark as paid) ---
  const onMarkAsPaid = async (
    visit: VisitSummary,
    paymentType: PaymentType,
    verificationId?: number | string | null
  ) => {
    if (!visit?.id) return;
    try {
      const response = await axios.patch(
        `/api/order/approve/cashier/${visit.id}`,
        { paymentType, verificationId }
      );
      const data = unwrapApiData(response.data) as {
        visit: VisitSummary;
        visitClosed?: boolean;
      };

      if (data?.visit) {
        toast.success("Visit marked as paid!");

        // Remove from billing tab
        setBillingVisits((prev) => prev.filter((v) => v.id !== visit.id));

        // Update in all visits (for management tab)
        setAllVisits((prev) =>
          prev.map((v) => (v.id === visit.id ? data.visit : v))
        );

        // Emit socket events
        if (socket && restaurantId) {
          socket.emit("visit-paid", {
            visit: data.visit,
            room: restaurantId,
          });

          // Emit visit-closed if backend indicated closed
          if (data.visitClosed) {
            socket.emit("visit-closed", {
              visit: data.visit,
              room: restaurantId,
            });
          }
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
      await axios.post("/api/order/complete", {
        visitId: visit.id,
      });

      toast.success("Table released successfully!");

      // Remove from both tabs
      setAllVisits((prev) => prev.filter((v) => v.id !== visit.id));
      setBillingVisits((prev) => prev.filter((v) => v.id !== visit.id));

      // Emit event
      if (socket && isConnected) {
        socket.emit("visit-closed", { visit: visit, room: restaurantId });
      }
    } catch (err) {
      console.error("Release table failed", err);
      toast.error(getApiErrorMessage(err, "Failed to release table"));
    }
  };

  // --- Socket listeners for real-time updates ---
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewOrder = (payload: { order: OrderSummary }) => {
      const order = payload.order;
      setAllVisits((prev) => mergeOrderIntoVisits(order, prev));
    };

    const handleOrderUpdate = (payload: { order: OrderSummary }) => {
      const order = payload.order;
      setAllVisits((prev) => {
        const updated = mergeOrderIntoVisits(order, prev);

        // Check if any visits should move to billing
        const visitsReadyForBilling = updated.filter(
          (visit) =>
            shouldBeInBilling(visit) &&
            visit.status !== "billing" &&
            visit.status !== "paid"
        );

        if (visitsReadyForBilling.length > 0) {
          setBillingVisits((billingPrev) => {
            const existingBillingIds = new Set(billingPrev.map((v) => v.id));
            const newBillingVisits = visitsReadyForBilling.filter(
              (v) => !existingBillingIds.has(v.id)
            );
            return [
              ...billingPrev,
              ...newBillingVisits.map((v) => ({
                ...v,
                status: "billing" as const,
              })),
            ];
          });
        }

        return updated;
      });
    };

    const handleOrderCancelled = (payload: { order: OrderSummary }) => {
      const order = payload.order;
      removeCancelledOrder(order.id);
    };

    const handleVisitPaid = (payload: { visit: VisitSummary }) => {
      const visit = payload.visit;
      const visitId = visit.id;

      setBillingVisits((prev) => prev.filter((v) => v.id !== visitId));
      setAllVisits((prev) =>
        prev.map((v) =>
          v.id === visitId ? { ...v, ...visit, status: "paid" as const } : v
        )
      );
    };

    const handleVisitClosed = (payload: { visit: VisitSummary }) => {
      const visit = payload.visit;
      const visitId = visit.id;

      setAllVisits((prev) => prev.filter((v) => v.id !== visitId));
      setBillingVisits((prev) => prev.filter((v) => v.id !== visitId));
    };

    socket.on?.("order-placed", handleNewOrder as (...args: unknown[]) => void);
    socket.on?.("order-status-update", handleOrderUpdate as (...args: unknown[]) => void);
    socket.on?.("order-cancelled", handleOrderCancelled as (...args: unknown[]) => void);
    socket.on?.("visit-paid", handleVisitPaid as (...args: unknown[]) => void);
    socket.on?.("visit-closed", handleVisitClosed as (...args: unknown[]) => void);

    return () => {
      socket.off?.("order-placed", handleNewOrder as (...args: unknown[]) => void);
      socket.off?.("order-status-update", handleOrderUpdate as (...args: unknown[]) => void);
      socket.off?.("order-cancelled", handleOrderCancelled as (...args: unknown[]) => void);
      socket.off?.("visit-paid", handleVisitPaid as (...args: unknown[]) => void);
      socket.off?.("visit-closed", handleVisitClosed as (...args: unknown[]) => void);
    };
  }, [socket, isConnected, mergeOrderIntoVisits, shouldBeInBilling, removeCancelledOrder]);

  // --- Initial fetch ---
  useEffect(() => {
    if (status === "authenticated" && restaurantId) {
      fetchAllOrders();
      const handleOnline = () => fetchAllOrders();
      window.addEventListener("online", handleOnline);
      return () => window.removeEventListener("online", handleOnline);
    }
  }, [status, restaurantId, fetchAllOrders]);

  // --- Loading state ---
  if (loading || status === "loading") {
    return <CashierSkeleton />;
  }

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
    </div>
  );
}
