"use client";
import { PackageCheck, Edit, Trash2, MoreVertical, Truck, Calendar, Copy, ChevronDown, ChevronRight, Utensils, Cpu } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export default function PurchaseList({ 
  purchases, 
  onDelete,
  onEdit 
}) {
  const [actionLoading, setActionLoading] = useState({});
  const [expandedRows, setExpandedRows] = useState({});

  const toggleRow = (purchaseId) => {
    setExpandedRows(prev => ({
      ...prev,
      [purchaseId]: !prev[purchaseId]
    }));
  };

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
    const duplicatePurchase = {
      ...purchase,
      id: undefined,
      orderNumber: `${purchase.orderNumber}-COPY`,
      status: 'PENDING',
      orderDate: new Date().toISOString().split('T')[0]
    };
    
    if (onEdit) {
      onEdit(duplicatePurchase, true);
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      PENDING: { variant: "secondary", label: "Pending" },
      ORDERED: { variant: "outline", label: "Ordered" },
      RECEIVED: { variant: "default", label: "Received" },
      CANCELLED: { variant: "destructive", label: "Cancelled" }
    };
    
    const config = statusConfig[status?.toUpperCase()] || statusConfig.PENDING;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const formatDate = (dateString) => {
    return dateString ? new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }) : "—";
  };

  const formatCurrency = (amount) => {
    return `ETB ${amount?.toFixed(2) || "0.00"}`;
  };

  // Count items by type
  const getItemCounts = (purchase) => {
    const ingredientCount = purchase.ingredientPurchases?.length || 0;
    const assetCount = purchase.assetPurchases?.length || 0;
    return { ingredientCount, assetCount, total: ingredientCount + assetCount };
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

      {/* Purchase Table */}
      <div className="border rounded-lg bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]"></TableHead>
              <TableHead className="w-[200px]">Order Details</TableHead>
              <TableHead className="w-[150px]">Supplier</TableHead>
              <TableHead className="w-[100px]">Items</TableHead>
              <TableHead className="w-[120px]">Total Amount</TableHead>
              <TableHead className="w-[100px]">Status</TableHead>
              <TableHead className="w-[100px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchases.map((purchase) => {
              const { ingredientCount, assetCount, total } = getItemCounts(purchase);
              const isExpanded = expandedRows[purchase.id];
              
              return (
                <Collapsible key={purchase.id} asChild open={isExpanded}>
                  <>
                    <TableRow className="border-b hover:bg-muted/50">
                      <TableCell>
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleRow(purchase.id)}
                            className="h-8 w-8 p-0"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </Button>
                        </CollapsibleTrigger>
                      </TableCell>
                      
                      <TableCell>
                        <div>
                          <div className="font-semibold text-foreground">
                            {purchase.orderNumber}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {formatDate(purchase.orderDate)}
                          </div>
                        </div>
                      </TableCell>
                      
                      <TableCell>
                        <div className="text-sm">
                          {purchase.supplier?.name || "—"}
                        </div>
                      </TableCell>
                      
                      <TableCell>
                        <div className="flex flex-col gap-1 text-sm">
                          {ingredientCount > 0 && (
                            <div className="flex items-center gap-1">
                              <Utensils className="w-3 h-3" />
                              <span>{ingredientCount} ingredients</span>
                            </div>
                          )}
                          {assetCount > 0 && (
                            <div className="flex items-center gap-1">
                              <Cpu className="w-3 h-3" />
                              <span>{assetCount} assets</span>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      
                      <TableCell className="font-semibold">
                        {formatCurrency(purchase.finalAmount)}
                      </TableCell>
                      
                      <TableCell>
                        {getStatusBadge(purchase.status)}
                      </TableCell>
                      
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem 
                              onClick={() => handleEdit(purchase)}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              <Edit className="w-4 h-4" />
                              Edit Order
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDuplicate(purchase)}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              <Copy className="w-4 h-4" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDelete(purchase.id)}
                              className="flex items-center gap-2 cursor-pointer text-destructive focus:text-destructive"
                              disabled={actionLoading[purchase.id]}
                            >
                              <Trash2 className="w-4 h-4" />
                              {actionLoading[purchase.id] ? 'Deleting...' : 'Delete'}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                    
                    <CollapsibleContent asChild>
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={7} className="p-0">
                          <div className="p-4 pl-12">
                            {/* Order Details */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                              <div>
                                <h4 className="font-semibold mb-3 text-foreground">Order Information</h4>
                                <div className="space-y-2 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Order Date:</span>
                                    <span>{formatDate(purchase.orderDate)}</span>
                                  </div>
                                  {purchase.receivedDate && (
                                    <div className="flex justify-between">
                                      <span className="text-muted-foreground">Received Date:</span>
                                      <span>{formatDate(purchase.receivedDate)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Tax Rate:</span>
                                    <span>{purchase.taxRate ? `${(purchase.taxRate * 100).toFixed(1)}%` : "0%"}</span>
                                  </div>
                                  {purchase.notes && (
                                    <div className="flex justify-between">
                                      <span className="text-muted-foreground">Notes:</span>
                                      <span className="text-right">{purchase.notes}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              <div>
                                <h4 className="font-semibold mb-3 text-foreground">Amount Breakdown</h4>
                                <div className="space-y-2 text-sm">
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Subtotal:</span>
                                    <span>{formatCurrency(purchase.totalAmount)}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Tax:</span>
                                    <span>{formatCurrency(purchase.taxAmount)}</span>
                                  </div>
                                  <div className="flex justify-between font-semibold border-t pt-2">
                                    <span>Total:</span>
                                    <span>{formatCurrency(purchase.finalAmount)}</span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Items Sections */}
                            <div className="space-y-6">
                              {/* Ingredients Section */}
                              {ingredientCount > 0 && (
                                <div>
                                  <h4 className="font-semibold mb-3 text-foreground flex items-center gap-2">
                                    <Utensils className="w-4 h-4" />
                                    Ingredients ({ingredientCount})
                                  </h4>
                                  <div className="border rounded-lg overflow-hidden">
                                    <Table>
                                      <TableHeader>
                                        <TableRow>
                                          <TableHead>Ingredient</TableHead>
                                          <TableHead className="text-right">Quantity</TableHead>
                                          <TableHead className="text-right">Unit Cost</TableHead>
                                          <TableHead className="text-right">Total</TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {purchase.ingredientPurchases?.map((item) => (
                                          <TableRow key={item.id}>
                                            <TableCell>
                                              <div className="font-medium">
                                                {item.ingredient?.name || "Unknown Ingredient"}
                                              </div>
                                              {item.batchNumber && (
                                                <div className="text-xs text-muted-foreground">
                                                  Batch: {item.batchNumber}
                                                </div>
                                              )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                              {item.orderQuantity} {item.unit?.symbol}
                                              {item.receivedQuantity !== item.orderQuantity && (
                                                <div className="text-xs text-orange-600">
                                                  Received: {item.receivedQuantity}
                                                </div>
                                              )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                              {formatCurrency(item.unitCost)}
                                            </TableCell>
                                            <TableCell className="text-right font-medium">
                                              {formatCurrency(item.totalCost)}
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                      </TableBody>
                                    </Table>
                                  </div>
                                </div>
                              )}

                              {/* Assets Section */}
                              {assetCount > 0 && (
                                <div>
                                  <h4 className="font-semibold mb-3 text-foreground flex items-center gap-2">
                                    <Cpu className="w-4 h-4" />
                                    Assets ({assetCount})
                                  </h4>
                                  <div className="border rounded-lg overflow-hidden">
                                    <Table>
                                      <TableHeader>
                                        <TableRow>
                                          <TableHead>Asset</TableHead>
                                          <TableHead className="text-right">Quantity</TableHead>
                                          <TableHead className="text-right">Unit Cost</TableHead>
                                          <TableHead className="text-right">Total</TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {purchase.assetPurchases?.map((item) => (
                                          <TableRow key={item.id}>
                                            <TableCell>
                                              <div className="font-medium">
                                                {item.asset?.name || "Unknown Asset"}
                                              </div>
                                              {item.serialNumber && (
                                                <div className="text-xs text-muted-foreground">
                                                  S/N: {item.serialNumber}
                                                </div>
                                              )}
                                              {item.location && (
                                                <div className="text-xs text-muted-foreground">
                                                  Location: {item.location}
                                                </div>
                                              )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                              {item.orderQuantity} pcs
                                            </TableCell>
                                            <TableCell className="text-right">
                                              {formatCurrency(item.unitCost)}
                                            </TableCell>
                                            <TableCell className="text-right font-medium">
                                              {formatCurrency(item.totalCost)}
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                      </TableBody>
                                    </Table>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    </CollapsibleContent>
                  </>
                </Collapsible>
              );
            })}
          </TableBody>
        </Table>

        {purchases.length === 0 && (
          <div className="text-center py-16">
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