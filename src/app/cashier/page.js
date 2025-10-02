"use client";

import { useEffect, useState, useCallback } from "react";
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

export default function CashierClient() {
  // --- Session & Socket ---
  const { data: session, status } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);

  // --- Local State ---
  const [billingVisits, setBillingVisits] = useState([]); // Visits waiting for payment
  const [allVisits, setAllVisits] = useState([]); 
  const [loading, setLoading] = useState(true);

  // ---  Check if all orders in visit are served ---
  const areAllOrdersServed = useCallback((visit) => {
    return visit.orders?.every(order => order.status === "served");
  }, []);

  // ---  Check if visit should be in billing ---
  const shouldBeInBilling = useCallback((visit) => {
    return visit.status === "billing" || areAllOrdersServed(visit);
  }, [areAllOrdersServed]);

  // ---  Merge order into existing visit or create new visit ---
  const mergeOrderIntoVisits = useCallback((order, currentVisits) => {
    const visitId = order.visitId || order.visit?.id;
    if (!visitId) return currentVisits;

    const existingVisitIndex = currentVisits.findIndex(v => v.id === visitId);
    
    if (existingVisitIndex >= 0) {
      // Update existing visit
      return currentVisits.map((visit, index) => {
        if (index !== existingVisitIndex) return visit;
        
        // Check if order already exists in visit
        const orderExists = visit.orders?.some(o => o.id === order.id);
        
        if (orderExists) {
          // Update existing order
          return {
            ...visit,
            orders: visit.orders.map(o => o.id === order.id ? order : o),
            status: order.visit?.status || visit.status,
            table: order.table || visit.table,
            user: order.user || visit.user
          };
        } else {
          // Add new order to visit
          return {
            ...visit,
            orders: [...(visit.orders || []), order],
            status: order.visit?.status || visit.status,
            table: order.table || visit.table,
            user: order.user || visit.user
          };
        }
      });
    } else {
      // Create new visit
      return [...currentVisits, {
        id: visitId,
        ...order.visit,
        table: order.table,
        user: order.user,
        orders: [order]
      }];
    }
  }, []);

  // --- Fetch visits from backend (initial + retry) ---
  const fetchAllOrders = useCallback(async () => {
    if (!restaurantId || status !== "authenticated") return;
    setLoading(true);
    try {
      const res = await axios.get("/api/cashier/");
      
      // Combine all visits
      const allVisitsData = [
        ...(res.data.billingVisits || []),
        ...(res.data.ongoingVisits || [])
      ];

      // Set all visits for management tab
      setAllVisits(allVisitsData);

      // Set billing visits (only those ready for payment)
      const finalBillingVisits = allVisitsData.filter(visit => 
        shouldBeInBilling(visit) && visit.status !== "paid"
      );

      setBillingVisits(finalBillingVisits);
    } catch (err) {
      console.error("Failed to fetch orders", err);
      toast.error("Failed to load visits");
    } finally {
      setLoading(false);
    }
  }, [restaurantId, status, shouldBeInBilling]);

  // --- Update order status (preparing, ready, served, etc.) ---
  const onUpdateStatus = useCallback(
    async (orderId, newStatus, visitId) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot update orders.");
        return;
      }
      try {
        const res = await axios.patch(`/api/cashier/manage/order/`, {
          orderId,
          visitId,
          newStatus,
        });
        if (res.status === 200 && res.data) {
          socket.emit("order-status-update", {
            order: res.data,
            room: restaurantId,
          });
          // console.log("Socket emitted order-status-update", res.data);
        }
      } catch (err) {
        console.error("Error updating order status:", err);
        toast.error("Failed to update order status");
      }
    },
    [socket, isConnected, restaurantId]
  );

  // --- Approve a billing visit (mark as paid) ---
  const onMarkAsPaid = async (visit, paymentType) => {
    if (!visit?.id) return;
    try {
      const { data } = await axios.patch(
        `/api/order/approve/cashier/${visit.id}`,
        { paymentType }
      );

      if (data?.visit) {
        toast.success("Visit marked as paid!");

        // Remove from billing tab
        setBillingVisits(prev => prev.filter(v => v.id !== visit.id));
        
        // Update in all visits (for management tab)
        setAllVisits(prev => 
          prev.map(v => 
            v.id === visit.id 
              ? data.visit // Use the complete updated visit from the API
              : v
          )
        );

        // Emit socket event with the updated visit (now includes items)
        if (socket && restaurantId) {
          socket.emit("visit-paid", { 
            visit: data.visit, // This now includes orders with items
            room: restaurantId 
          });
          // console.log("Emitted visit-paid for visit:", visit);
        }
      } else {
        toast.error("Failed to mark visit as paid");
      }
    } catch (err) {
      console.error("Error marking visit as paid:", err);
      toast.error(err?.response?.data?.error || "Failed to mark visit as paid");
    }
  };
  
  // --- Release table after payment ---
  const handleReleaseTable = async (visit) => {
    if (!visit) return;

    if (visit.status !== "paid") {
      toast.error("Visit must be paid before releasing table");
      return;
    }

    try {
      const { data } = await axios.post("/api/order/complete", {
        visitId: visit.id,
      });

      toast.success("Table released successfully!");

      // Remove from both tabs
      setAllVisits(prev => prev.filter(v => v.id !== visit.id));
      setBillingVisits(prev => prev.filter(v => v.id !== visit.id));

      // Emit event
      if (socket && isConnected) {
        socket.emit("visit-closed", { visit: visit, room: restaurantId });
        // console.log("Emitted visit-closed event for visit:", visit);
      }
    } catch (err) {
      console.error("Release table failed", err);
      toast.error(err?.response?.data?.error || "Failed to release table");
    }
  };

  // --- Cancel a visit/order ---
  const handleCancel = useCallback(
    async (orderId) => {
      if (!isConnected) {
        toast.error("You are offline. Cannot cancel orders.");
        return;
      }
      try {
        const res = await axios.post("/api/order/cancel", { orderId });
        if (res.status === 200 && res.data) {
          toast.success("Order cancelled successfully");

          const visitId = res.data.visitId;
          
          // Remove from both tabs
          setAllVisits(prev => prev.filter(v => v.id !== visitId));
          setBillingVisits(prev => prev.filter(v => v.id !== visitId));

          // Emit "order-cancelled"
         if(socket && isConnected){
           socket.emit("order-cancelled", {
            order: res.data,
            room: restaurantId,
          });
         }
          // console.log("Emitted order-cancelled", res.data);
        }
      } catch (err) {
        console.error("Failed to cancel order:", err);
        toast.error("Failed to cancel order");
      }
    },
    [isConnected, socket, restaurantId]
  );

  // --- Socket listeners for real-time updates ---
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewOrder = (payload) => {
      const order = payload.order;
      // console.log("New order received:", order);
      
      setAllVisits(prev => mergeOrderIntoVisits(order, prev));
    };

    const handleOrderUpdate = (payload) => {
      const order = payload.order;
      // console.log("Order update received:", order);

      // Update all visits
      setAllVisits(prev => {
        const updated = mergeOrderIntoVisits(order, prev);
        
        // Check if any visits should move to billing (all orders served)
        const visitsReadyForBilling = updated.filter(visit => 
          shouldBeInBilling(visit) && 
          visit.status !== "billing" && 
          visit.status !== "paid"
        );

        if (visitsReadyForBilling.length > 0) {
          // Update billing tab
          setBillingVisits(billingPrev => {
            const existingBillingIds = new Set(billingPrev.map(v => v.id));
            const newBillingVisits = visitsReadyForBilling.filter(v => !existingBillingIds.has(v.id));
            return [...billingPrev, ...newBillingVisits.map(v => ({ ...v, status: "billing" }))];
          });
        }

        return updated;
      });
    };

    const handleOrderServed = (payload) => {
      const order = payload.order;
      // console.log("Order served received:", order);

      // Update all visits and check for billing
      setAllVisits(prev => {
        const updated = mergeOrderIntoVisits(order, prev);
        
        // Find visits that should move to billing
        const visitsReadyForBilling = updated.filter(visit => 
          shouldBeInBilling(visit) && 
          visit.status !== "billing" && 
          visit.status !== "paid"
        );

        if (visitsReadyForBilling.length > 0) {
          // Update billing tab
          setBillingVisits(billingPrev => {
            const existingBillingIds = new Set(billingPrev.map(v => v.id));
            const newBillingVisits = visitsReadyForBilling.filter(v => !existingBillingIds.has(v.id));
            return [...billingPrev, ...newBillingVisits.map(v => ({ ...v, status: "billing" }))];
          });
        }

        return updated;
      });
    };

    const handleVisitPaid = (payload) => {
      const visit = payload.visit;
      // console.log("Visit paid received:", visit);
      const visitId = visit.id;
      
      // console.log("Visit paid - removing from billing only:", visitId);
      
      // Remove only from billing tab
      setBillingVisits(prev => prev.filter(v => v.id !== visitId));
      
      // Update in management tab to show paid status
      setAllVisits(prev => 
        prev.map(v => 
          v.id === visitId 
            ? { ...v, ...visit, status: "paid" } // Update with paid status
            : v
        )
      );
    };

    const handleVisitClosed = (payload) => {
      const visit = payload.visit;
      // console.log("Visit closed received:", visit);
      const visitId = visit.id;
      
      // console.log("Visit closed - removing from both tabs:", visitId);
      
      // Remove from both tabs for closed visits
      setAllVisits(prev => prev.filter(v => v.id !== visitId));
      setBillingVisits(prev => prev.filter(v => v.id !== visitId));
    };

    const handleOrderCancelled = (payload) => {
      const order = payload.order;
      const visitId = order.visitId || order.visit?.id;
      
      // console.log("Order cancelled - removing visit:", visitId);
      
      // Remove from both tabs for cancelled orders
      setAllVisits(prev => prev.filter(v => v.id !== visitId));
      setBillingVisits(prev => prev.filter(v => v.id !== visitId));
    };

    socket.on("order-placed", handleNewOrder);
    socket.on("order-status-update", handleOrderUpdate);
    socket.on("order-served", handleOrderServed);

    // Separate handlers for different events
    socket.on("visit-paid", handleVisitPaid); // Only remove from billing
    socket.on("visit-closed", handleVisitClosed); // Remove from both
    socket.on("order-cancelled", handleOrderCancelled); // Remove from both

    return () => {
      socket.off("order-placed", handleNewOrder);
      socket.off("order-status-update", handleOrderUpdate);
      socket.off("order-served", handleOrderServed);
      socket.off("visit-paid", handleVisitPaid);
      socket.off("visit-closed", handleVisitClosed);
      socket.off("order-cancelled", handleOrderCancelled);
    };
  }, [socket, isConnected, mergeOrderIntoVisits, shouldBeInBilling]);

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
      {/* --- Header --- */}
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

      {/* --- Tabs --- */}
      <Tabs defaultValue="billing">
        <TabsList className="mb-4 rounded-full bg-sidebar-border p-1.5 max-w-md">
          <TabsTrigger className="rounded-full" value="billing">
            Billing ({billingVisits.length})
          </TabsTrigger>
          <TabsTrigger className="rounded-full" value="management">
            Management ({allVisits.length})
          </TabsTrigger>
          <TabsTrigger className="rounded-full" value="inventory">
            Inventory
          </TabsTrigger>
        </TabsList>

        {/* Billing Tab */}
        <TabsContent value="billing">
          {billingVisits.length === 0 ? (
            <p className="text-muted-foreground">No billing orders.</p>
          ) : (
            <CashierCard
              visits={billingVisits}
              onApproveVisit={onMarkAsPaid}
              onCancelOrder={onUpdateStatus}
            />
          )}
        </TabsContent>

        {/* Management Tab */}
        <TabsContent value="management">
          {allVisits.length === 0 ? (
            <p className="text-muted-foreground">No ongoing orders.</p>
          ) : (
            <CashierManagementCard
              visits={allVisits}
              onCancel={handleCancel}
              onReleaseTable={handleReleaseTable}
              onUpdateStatus={onUpdateStatus}
              onMarkAsPaid={onMarkAsPaid}
            />
          )}
        </TabsContent>

        {/* Inventory Tab */}
        <TabsContent value="inventory">
          <p className="text-muted-foreground">
            Inventory features will be available soon.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}