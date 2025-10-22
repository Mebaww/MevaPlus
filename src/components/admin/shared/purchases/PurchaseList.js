"use client";
import { PackageCheck } from "lucide-react";

export default function PurchaseList({ purchases }) {
  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl md:text-2xl font-bold text-foreground flex items-center gap-2">
          <PackageCheck className="w-6 h-6 text-[#F0B949]" />
          Received Purchases
        </h2>
        <div className="text-sm text-muted-foreground">
          {purchases.length} received orders
        </div>
      </div>

      {/* Purchase List */}
      <div className="space-y-4">
        {purchases.map((purchase) => (
          <div
            key={purchase.id}
            className="border rounded-lg p-4 hover:shadow-md transition-shadow "
          >
            <div className="flex justify-between items-start mb-3">
              <div>
                <h3 className="font-semibold text-lg text-foreground">
                  {purchase.orderNumber}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Supplier: {purchase.supplier?.name || "—"}
                </p>
                <p className="text-sm text-muted-foreground">
                  Date:{" "}
                  {purchase.orderDate
                    ? new Date(purchase.orderDate).toLocaleDateString()
                    : "—"}
                </p>
              </div>

              <div className="text-right">
                <span className="px-2 py-1 rounded-full text-xs font-medium bg-[#F0B949]/20 text-foreground">
                  Received
                </span>
                <p className="text-lg font-bold text-foreground mt-1">
                  ETB {purchase.finalAmount?.toFixed(2) || "0.00"}
                </p>
              </div>
            </div>

            {/* Items */}
            <div>
              <h4 className="font-medium text-foreground mb-2">Items</h4>
              <div className="space-y-2 text-sm">
                {purchase.items?.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between text-muted-foreground"
                  >
                    <span>
                      {item.ingredient?.name || item.asset?.name} ×{" "}
                      {item.orderQuantity} {item.unit?.symbol}
                    </span>
                    <span>ETB {item.totalCost.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}

        {purchases.length === 0 && (
          <div className="text-center py-10 text-muted-foreground">
            No received purchases yet.
          </div>
        )}
      </div>
    </div>
  );
}
