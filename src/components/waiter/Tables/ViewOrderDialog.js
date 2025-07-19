"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export default function ViewOrderDialog({ order, onClose, tableName }) {
  if (!order) return null;
  console.log("Order data in ViewOrderDialog:", order); // Keep this for debugging the structure if needed

  const total = order.total ?? 0; // Use nullish coalescing for safety
  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md space-y-4">
        <DialogHeader>
          <DialogTitle>
            Order #{order.id} - Table {tableName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          <div className="text-sm">
            <strong>Status:</strong>{" "}
            <span
              className={`${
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

          <div className="text-sm">
            <strong>Total:</strong> {total.toFixed(2) + " Birr"}
          </div>

          <div className="space-y-1">
            <strong>Items:</strong>
            <ul className="pl-4 list-disc text-sm">
              {order.items?.map((item) => (
                <li key={item.id} className="mb-2"> {/* Added mb-2 for spacing */}
                  {item.dish.name} x {item.quantity}

                  {/* Display Modifiers */}
                  {item.modifiers?.length > 0 && (
                    <div className="pl-4 text-gray-700"> {/* Added div for better structure */}
                        <p className="font-semibold text-xs mt-1">Modifiers:</p>
                        {item.modifiers.map((modifierGroup) => (
                            <div key={modifierGroup.groupId} className="ml-2 mb-1"> {/* Use groupId for key */}
                                <p className="text-xs italic">{modifierGroup.groupName}:</p>
                                <ul className="pl-4 list-[square] text-gray-600 text-xs">
                                    {modifierGroup.options.map((option) => (
                                        // Use modifierOptionId or a unique identifier for the option's key
                                        <li key={option.modifierOptionId || option.id}> 
                                            {option.name} {option.quantity > 1 ? `x ${option.quantity}` : ''} (+{option.price.toFixed(2)} Br)
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                  )}

                  {/* Display Add-ons */}
                  {item.addOns?.length > 0 && (
                    <div className="pl-4 text-gray-700"> {/* Added div for better structure */}
                        <p className="font-semibold text-xs mt-1">Add-ons:</p>
                        <ul className="pl-4 list-[circle] text-gray-600 text-xs">
                            {item.addOns.map((addon) => (
                                <li key={addon.id}>
                                    {addon.name} x{addon.quantity} (+{addon.price.toFixed(2)} Br)
                                </li>
                            ))}
                        </ul>
                    </div>
                  )}

                  {/* Display Note */}
                  {item.note && (
                    <p className="text-xs italic text-gray-500 mt-1">Note: {item.note}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}