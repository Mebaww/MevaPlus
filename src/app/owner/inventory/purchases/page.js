"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import PurchaseList from "@/components/admin/shared/purchases/PurchaseList";
import PurchaseReceive from "@/components/admin/shared/purchases/PurchaseReceive";
import { PlusCircle, PackageCheck } from "lucide-react";

export default function PurchasesPage() {
  const [data, setData] = useState({
    purchases: [],
    suppliers: [],
    ingredients: [],
    units: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("list");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/inventory/purchase?include=all");
      const result = await response.json();

      if (result.success) {
        setData(result.data);
      } else {
        console.error("Error fetching data:", result.error);
      }
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePurchase = async (purchaseData) => {
    try {
      const response = await fetch("/api/admin/inventory/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(purchaseData),
      });

      const result = await response.json();

      if (result.success) {
        setActiveTab("list");
        fetchData();
        return { success: true, message: result.message };
      } else {
        return { success: false, error: result.error };
      }
    } catch {
      return { success: false, error: "Failed to create purchase" };
    }
  };

  const handleReceivePurchase = async (purchaseId, receiveData) => {
    try {
      const response = await fetch(
        `/api/purchase-orders/${purchaseId}/receive`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(receiveData),
        }
      );

      const result = await response.json();

      if (result.success) {
        setActiveTab("list");
        fetchData();
        return { success: true, message: result.message };
      } else {
        return { success: false, error: result.error };
      }
    } catch {
      return { success: false, error: "Failed to receive purchase" };
    }
  };

  const handleUpdateStatus = async (purchaseId, status) => {
    try {
      const response = await fetch(
        `/api/purchase-orders/${purchaseId}/status`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );

      const result = await response.json();

      if (result.success) {
        fetchData();
        return { success: true, message: result.message };
      } else {
        return { success: false, error: result.error };
      }
    } catch {
      return { success: false, error: "Failed to update status" };
    }
  };

  const handleDeletePurchase = async (purchaseId) => {
    if (!confirm("Are you sure you want to delete this purchase order?"))
      return;

    try {
      const response = await fetch(`/api/purchase-orders/${purchaseId}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (result.success) {
        fetchData();
      } else {
        console.error(result.error);
      }
    } catch {
      console.error("Failed to delete purchase");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64  text-lg font-medium">
        Loading purchases...
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 md:py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-6">
        <h1 className="text-2xl md:text-3xl font-bold ">Purchase Management</h1>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-3 border-b  mb-6">
        {[
          { key: "list", label: `Purchase Orders (${data.purchases.length})` },

          { key: "receive", label: "Quick Receive" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 font-medium transition-colors duration-200 border-b-2 ${
              activeTab === tab.key
                ? "text-popover-foreground border-popover-foreground"
                : "border-transparent text-muted-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <Card className=" shadow-sm">
        <CardContent className="p-4 md:p-6">
          {activeTab === "list" && (
            <PurchaseList
              purchases={data.purchases}
              onReceive={handleReceivePurchase}
              onUpdateStatus={handleUpdateStatus}
              onDelete={handleDeletePurchase}
            />
          )}

          {activeTab === "receive" && (
            <PurchaseReceive
              ingredients={data.ingredients}
              units={data.units}
              suppliers={data.suppliers}
              onSubmit={handleCreatePurchase}
              onCancel={() => setActiveTab("list")}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
