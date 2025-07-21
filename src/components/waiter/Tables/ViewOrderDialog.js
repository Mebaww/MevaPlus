"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { format, isValid } from "date-fns";

export default function ViewOrderDialog({ order, onClose, tableName }) {
  if (!order) return null;

  const total = order.total ?? 0;
  const createdAtDate = order.createdAt ? new Date(order.createdAt) : null;
  const formattedDate =
    createdAtDate && isValid(createdAtDate)
      ? format(createdAtDate, "PPpp")
      : "N/A";

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg space-y-6">
        <DialogHeader>
          <DialogTitle className="text-primary-700 font-bold text-lg">
            Order #{order.id} - Table {tableName}
          </DialogTitle>
        </DialogHeader>

        {/* Order Status  */}
        <div className="space-y-2 text-sm text-gray-800">
          <div className="flex justify-between items-center border-b border-gray-200 pb-2">
            <span className="font-semibold">Status:</span>
            <span
              className={`font-semibold ${
                order.status === "pending"
                  ? "text-yellow-600"
                  : order.status === "completed"
                  ? "text-green-600"
                  : "text-red-600"
              }`}
            >
              {order.status}
            </span>
          </div>

          <div className="flex justify-between items-center border-b border-gray-200 pb-2">
            <span className="font-semibold">Ordered at:</span>
            <span>{formattedDate}</span>
          </div>

          {order.user && (
            <div className="flex justify-between items-center border-b border-gray-200 pb-2">
              <span className="font-semibold">Waiter:</span>
              <span>{order.user.name ?? "N/A"}</span>
            </div>
          )}

          <div className="flex justify-between items-center font-semibold text-primary-700 border-b border-gray-200 pb-2">
            <span>Total:</span>
            <span>{total.toFixed(2)} Birr</span>
          </div>
        </div>

        {/* Order Items */}
        <div className="space-y-4">
          <h3 className="text-primary-700 font-semibold border-b border-gray-300 pb-1">
            Items
          </h3>
          <ul className="list-disc pl-6 space-y-4 text-gray-700 text-sm max-h-80 overflow-y-auto">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="border rounded-md p-3 shadow-sm bg-white"
              >
                <div className="flex justify-between font-semibold text-base mb-1">
                  <span>{item.name} × {item.quantity}</span>
                  <span className="text-primary-700 font-semibold">
                    {item.totalPrice} Br
                  </span>
                </div>

                <div className="text-xs text-gray-600 mb-1">
                  Base Price: {item.basePrice} Br
                </div>

                {/* Modifier Selections */}
                {item.modifierSelections?.length > 0 && (
                  <div className="mb-1">
                    <p className="font-semibold text-xs mb-0.5 text-primary-600">
                      Modifiers:
                    </p>
                    <ul className="pl-4 list-disc text-xs text-gray-600">
                      {item.modifierSelections.map((sel) => (
                        <li key={sel.id}>
                          <strong>{sel.modifierGroup?.name}:</strong> {sel.modifierOption?.name}{" "}
                          {sel.modifierOption?.price ? `(+${sel.modifierOption.price} Br)` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Add-ons */}
                {item.addOns?.length > 0 && (
                  <div className="mb-1">
                    <p className="font-semibold text-xs mb-0.5 text-primary-600">
                      Add-ons:
                    </p>
                    <ul className="pl-4 list-disc text-xs text-gray-600">
                      {item.addOns.map((addon, idx) => (
                        <li key={idx}>
                          {addon.name} × {addon.quantity} (+{addon.price} Br)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Note */}
                {item.note && (
                  <p className="text-xs italic text-gray-500 mt-1">
                    Note: {item.note}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
