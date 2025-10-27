"use client";
import { PackageCheck, Edit, Trash2, MoreVertical, Truck, Calendar, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

export default function PurchaseList({ 
  purchases, 
  onReceive, 
  onUpdateStatus, 
  onDelete,
  onEdit 
}) {
  const [actionLoading, setActionLoading] = useState({});

  const handleDelete = async (purchaseId) => {
    if (confirm("Are you sure you want to delete this purchase order? This action cannot be undone.")) {
      setActionLoading(prev => ({ ...prev, [purchaseId]: true }));
      const result = await onDelete(purchaseId);
      setActionLoading(prev => ({ ...prev, [purchaseId]: false }));
      
      if (result && !result.success) {
        alert(result.error || "Failed to delete purchase");
      }
    }
  };

  const handleEdit = (purchase) => {
    if (onEdit) {
      onEdit(purchase);
    }
  };

  const handleDuplicate = (purchase) => {
    // Create a duplicate for reordering
    const duplicatePurchase = {
      ...purchase,
      id: undefined, // Remove ID to create new
      orderNumber: `${purchase.orderNumber}-COPY`,
      status: 'pending',
      orderDate: new Date().toISOString().split('T')[0]
    };
    
    if (onEdit) {
      onEdit(duplicatePurchase, true); // true indicates it's a duplicate
    }
  };

  const handleMarkReceived = async (purchaseId) => {
    setActionLoading(prev => ({ ...prev, [purchaseId]: true }));
    const result = await onUpdateStatus(purchaseId, 'received');
    setActionLoading(prev => ({ ...prev, [purchaseId]: false }));
    
    if (result && !result.success) {
      alert(result.error || "Failed to update status");
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      pending: { variant: "secondary", label: "Pending" },
      ordered: { variant: "outline", label: "Ordered" },
      received: { variant: "default", label: "Received" },
      cancelled: { variant: "destructive", label: "Cancelled" }
    };
    
    const config = statusConfig[status?.toLowerCase()] || statusConfig.pending;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const formatDate = (dateString) => {
    return dateString ? new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }) : "—";
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-[#F0B949]/10 rounded-lg">
            <PackageCheck className="w-6 h-6 text-[#F0B949]" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-foreground">
              Purchase Orders
            </h2>
            <p className="text-sm text-muted-foreground">
              Manage and track your purchase orders
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Total Orders</div>
            <div className="text-lg font-semibold">{purchases.length}</div>
          </div>
        </div>
      </div>

      {/* Purchase List */}
      <div className="space-y-4">
        {purchases.map((purchase) => (
          <div
            key={purchase.id}
            className="border rounded-lg p-6 hover:shadow-md transition-all duration-200 bg-card"
          >
            {/* Header Row */}
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-4">
              <div className="flex-1">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 mb-2">
                  <h3 className="font-bold text-lg text-foreground">
                    {purchase.orderNumber}
                  </h3>
                  {getStatusBadge(purchase.status)}
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4" />
                    <span>Supplier: {purchase.supplier?.name || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    <span>Date: {formatDate(purchase.orderDate)}</span>
                  </div>
                  {purchase.expectedDate && (
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span>Expected: {formatDate(purchase.expectedDate)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Amount and Actions */}
              <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-end lg:items-end gap-3">
                <div className="text-right">
                  <div className="text-lg font-bold text-foreground">
                    ETB {purchase.finalAmount?.toFixed(2) || "0.00"}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Total Amount
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEdit(purchase)}
                    title="Edit Purchase"
                    className="h-9 px-3"
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="h-9 px-3">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem 
                        onClick={() => handleDuplicate(purchase)}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                        Reorder This Purchase
                      </DropdownMenuItem>
                      
                      {purchase.status !== 'RECEIVED' && (
                        <DropdownMenuItem 
                          onClick={() => handleMarkReceived(purchase.id)}
                          className="flex items-center gap-2 cursor-pointer"
                          disabled={actionLoading[purchase.id]}
                        >
                          <PackageCheck className="w-4 h-4" />
                          {actionLoading[purchase.id] ? 'Marking...' : 'Mark as Received'}
                        </DropdownMenuItem>
                      )}
                      
                      <DropdownMenuItem 
                        onClick={() => handleDelete(purchase.id)}
                        className="flex items-center gap-2 cursor-pointer text-destructive focus:text-destructive"
                        disabled={actionLoading[purchase.id]}
                      >
                        <Trash2 className="w-4 h-4" />
                        {actionLoading[purchase.id] ? 'Deleting...' : 'Delete Order'}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>

            {/* Items Section */}
            <div className="border-t pt-4">
              <h4 className="font-medium text-foreground mb-3 flex items-center gap-2">
                <PackageCheck className="w-4 h-4" />
                Order Items ({purchase.items?.length || 0})
              </h4>
              
              <div className="grid gap-3">
                {purchase.items?.map((item, index) => (
                  <div
                    key={item.id || index}
                    className="flex justify-between items-center p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="font-medium text-foreground">
                        {item.ingredient?.name || item.asset?.name || "Unnamed Item"}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Quantity: {item.orderQuantity} {item.unit?.symbol}
                        {item.receivedQuantity && item.receivedQuantity !== item.orderQuantity && (
                          <span className="ml-2 text-orange-600">
                            (Received: {item.receivedQuantity})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-foreground">
                        ETB {item.totalCost?.toFixed(2) || "0.00"}
                      </div>
                      {item.unitCost && (
                        <div className="text-sm text-muted-foreground">
                          ETB {item.unitCost.toFixed(2)} per {item.unit?.symbol}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            {purchase.notes && (
              <div className="border-t pt-3 mt-4">
                <div className="text-sm text-muted-foreground">
                  <span className="font-medium">Notes: </span>
                  {purchase.notes}
                </div>
              </div>
            )}
          </div>
        ))}

        {purchases.length === 0 && (
          <div className="text-center py-16 border-2 border-dashed border-muted rounded-lg">
            <PackageCheck className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No Purchase Orders Yet
            </h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">
              Get started by creating your first purchase order. Track your inventory purchases and manage supplier orders efficiently.
            </p>
            <Button onClick={() => window.location.reload()} variant="outline">
              Refresh Orders
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}