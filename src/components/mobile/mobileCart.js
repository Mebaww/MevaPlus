"use client";

import { useState } from "react";
import { useCartStore } from "@/lib/store/cart";
import {
  X,
  ShoppingCart,
  Plus,
  Minus,
  Trash,
  StickyNote,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import Modal from "../shared/Cart/Modal";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import AddonControl from "../shared/Cart/addOnControl";
import ModifierOptionRadio from "../shared/Cart/modifiersRadio";
import toast from "react-hot-toast"; // Ensure toast is imported
import { useSocket } from "@/hooks/use-socket";
import { Button } from "../ui/button";

export default function MobileCart() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [noteTargetItem, setNoteTargetItem] = useState(null);
  const [expandedAddOns, setExpandedAddOns] = useState({});
  const [expandedModifiers, setExpandedModifiers] = useState({});

  const {
    cart,
    addToCart,
    removeFromCart,
    DeleteFromCartCompletely,
    updateNote,
    updateAddOnQuantity,
    selectModifierOption,
    clearCart,
    clearSelectedTable,
    selectedTable,
  } = useCartStore();
  const router = useRouter();
  const pathname = usePathname();
  const isDeliveryMode = pathname === "/waiter/delivery";

  const { data: session } = useSession();
  const user = session?.user;
  const businessId = session?.user.businessId;
  const { socket, isConnected } = useSocket(businessId);
  const cartItems = Object.values(cart);

  // Calculate total price including modifiers and add-ons
  const totalAmount = cartItems.reduce((sum, item) => {
    const basePrice = item.price * item.quantity;

    const addOnsTotal = (item.directAddOns || []).reduce(
      (addonSum, a) => addonSum + a.price * (a.quantity || 0),
      0
    );

    const modifiersTotal = (item.modifierGroups || []).reduce(
      (groupSum, group) =>
        groupSum +
        (group.selectedOptions || []).reduce(
          (optSum, opt) => optSum + opt.price * (opt.quantity || 0),
          0
        ),
      0
    );

    return sum + basePrice + addOnsTotal + modifiersTotal;
  }, 0);

  const toggleAddOnVisibility = (itemName) => {
    setExpandedAddOns((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };

  const toggleModifierVisibility = (itemName) => {
    setExpandedModifiers((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };

  if (cartItems.length === 0) return null;

  // --- START: ORDERING LOGIC COPIED FROM CARTDRAWER ---
  const handlePlaceOrder = async () => {
    if (!selectedTable && !isDeliveryMode) {
      router.push("/waiter/tables");
      return;
    }

    if (!user) {
      // Added user check for robustness
      toast.error("Please log in to place an order.");
      router.push("/login");
      return;
    }

    if (cartItems.length === 0) {
      // Added empty cart check
      toast.error("Cart is empty.");
      return;
    }

    // Build order items payload with modifiers and add-ons selected only
    const orderItems = cartItems.map(
      ({
        dishId,
        name,
        quantity,
        price,
        note,
        directAddOns,
        modifierGroups,
      }) => {
        const basePrice = price * quantity;

        const addOnsTotal = (directAddOns || []).reduce(
          (acc, addon) => acc + addon.price * (addon.quantity || 0),
          0
        );

        const modifiersTotal = (modifierGroups || []).reduce(
          (groupSum, group) => {
            const optionsTotal = (group.selectedOptions || []).reduce(
              (optSum, opt) => optSum + opt.price * (opt.quantity || 0),
              0
            );
            return groupSum + optionsTotal;
          },
          0
        );

        const totalPrice = basePrice + addOnsTotal + modifiersTotal;

        return {
          dishId,
          name,
          quantity,
          basePrice, // Included basePrice for each item in payload
          addOnsTotal, // Included addOnsTotal for each item in payload
          modifiersTotal, // Included modifiersTotal for each item in payload
          totalPrice, // Included totalPrice for each item in payload
          ...(isDeliveryMode ? {} : { note: note || "" }), // Consistent note handling based on mode
          addOns: (directAddOns || [])
            .filter((a) => a.quantity > 0)
            .map((addon) => ({
              addOnId: addon.id,
              name: addon.name,
              quantity: addon.quantity,
              price: addon.price,
            })),
          modifiers: (modifierGroups || []).map((group) => ({
            groupId: group.id,
            groupName: group.name,
            options: (group.selectedOptions || [])
              .filter((opt) => opt.quantity > 0)
              .map((opt) => ({
                modifierOptionId: opt.id,
                name: opt.name,
                quantity: opt.quantity,
                price: opt.price,
              })),
          })),
        };
      }
    );

    const orderPayload = {
      type: isDeliveryMode ? "delivery" : "dine_in",
      tableId: isDeliveryMode ? null : selectedTable?.id,
      businessId: user.businessId,
      guests: 1, // Consider making this dynamic if needed
      userId: user.id,
      total: totalAmount, // Using the consistently calculated totalAmount
      items: orderItems,
    };

    try {
      const { data } = await axios.post("/api/order/create", orderPayload);

      if (data.success) {
        toast.success("Order placed successfully!");
        if (isConnected) {
          socket.emit("order-placed", { order: data.order, room: businessId });
          console.log("Sent order to cashier", data.order);
        } else {
          // If the socket is not connected for some reason, just log it.
          // We no longer need to force a refresh because the initial state fetch
          // will get the new data. The page refresh was a workaround.
          console.warn("Socket not connected, real-time update was skipped.");
        }
        clearCart();
        clearSelectedTable(); // Ensure this is called if it's part of your desired flow
        router.push("/waiter"); // Assuming /waiter is the redirect target
      } else {
        toast.error(data.error || "Failed to place order.");
        console.error("API error:", data.error);
      }
    } catch (error) {
      toast.error("An error occurred while placing the order.");
      console.error("Axios error:", error);
    }
  };

  return (
    <>
      {!isExpanded && (
        <Button
          onClick={() => setIsExpanded(true)}
          className="fixed bottom-20 right-4 z-[1500] bg-primary text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2"
          aria-label="Open cart"
        >
          <ShoppingCart className="w-5 h-5" />
          <span className="text-sm font-semibold">
            {totalAmount.toFixed(2)} Br
          </span>
        </Button>
      )}

      {isExpanded && (
        <div className="fixed inset-0 bg-background z-[9999] flex flex-col rounded-t-3xl shadow-2xl">
          {/* Header */}
          <div className="flex justify-between items-center px-4 py-3 border-b shadow-sm">
            <h2 className="text-lg font-bold text-foreground">Current Order</h2>
            <Button
            variant={'outline'}
              onClick={() => setIsExpanded(false)}
              aria-label="Close cart"
            >
              <X className="w-6 h-6 text-popover-foreground" />
            </Button>
          </div>
          {noteTargetItem && (
            <Modal
              title={`Note for ${noteTargetItem.name}`}
              initialNote={noteTargetItem.note || ""}
              onClose={() => setNoteTargetItem(null)}
              onSave={(note) => {
                updateNote(noteTargetItem.name, note);
                setNoteTargetItem(null);
              }}
            />
          )}
          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {cartItems.map((item) => {
              const showAddOns = expandedAddOns[item.name];
              const showModifiers = expandedModifiers[item.name];

              const basePriceTotal = item.price * item.quantity;

              const addOnsTotal = (item.directAddOns || []).reduce(
                (sum, a) => sum + a.price * (a.quantity || 0),
                0
              );

              const modifiersTotal = (item.modifierGroups || []).reduce(
                (sum, group) =>
                  sum +
                  (group.selectedOptions || []).reduce(
                    (optSum, opt) => optSum + opt.price * (opt.quantity || 0),
                    0
                  ),
                0
              );

              const totalPrice = basePriceTotal + addOnsTotal + modifiersTotal;

              return (
                <div
                  key={item.name}
                  className="bg-card rounded-xl p-3 shadow-sm space-y-2"
                  role="region"
                  aria-label={`Cart item: ${item.name}`}
                >
                  {/* Item Header */}
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-card-foreground">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Base: {item.price.toFixed(2)} Br × {item.quantity} ={" "}
                        {basePriceTotal.toFixed(2)} Br
                      </p>

                      {(addOnsTotal > 0 || modifiersTotal > 0) && (
                        <p className="text-xs text-secondary">
                          Extras: +{(addOnsTotal + modifiersTotal).toFixed(2)}{" "}
                          Br
                        </p>
                      )}

                      <p className="font-semibold text-popover-foreground">
                        Total: {totalPrice.toFixed(2)} Br
                      </p>

                      {item.note && (
                        <p className="text-[11px] text-muted-foreground italic mt-1">
                          📝 {item.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant={"outline"}
                        onClick={() => removeFromCart(item.name)}
                        className="p-1  rounded-full"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        <Minus className="w-4 h-4" />
                      </Button>
                      <span className="text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <Button
                        variant={"outline"}
                        onClick={() => addToCart(item)}
                        className="p-1  text-card-foreground rounded-full"
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                      <Button
                        variant={"destructive"}
                        onClick={() => DeleteFromCartCompletely(item.name)}
                        className=" ml-2"
                        aria-label={`Remove all ${item.name}`}
                      >
                        <Trash className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-between text-xs  font-medium">
                    <Button
                    variant={'outline'}
                      onClick={() => setNoteTargetItem(item)}
                      className="flex items-center gap-1"
                    >
                      <StickyNote size={14} />
                      Add Note
                    </Button>

                    {(item.directAddOns?.length ?? 0) > 0 && (
                      <Button
                      variant={'outline'}
                        onClick={() => toggleAddOnVisibility(item.name)}
                        className="flex items-center gap-1"
                        aria-expanded={showAddOns}
                        aria-controls={`addons-${item.name}`}
                      >
                        {showAddOns ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        )}
                        Add-ons
                      </Button>
                    )}

                    {(item.modifierGroups?.length ?? 0) > 0 && (
                      <Button
                      variant={'outline'}
                        onClick={() => toggleModifierVisibility(item.name)}
                        className="flex items-center gap-1"
                        aria-expanded={showModifiers}
                        aria-controls={`modifiers-${item.name}`}
                      >
                        {showModifiers ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        )}
                        Modifiers
                      </Button>
                    )}
                  </div>

                  {/* Add-ons Controls */}
                  {showAddOns && (
                    <div
                      id={`addons-${item.name}`}
                      className="pl-3 mt-2 space-y-1"
                      aria-live="polite"
                    >
                      {item.directAddOns.map((addon) => (
                        <AddonControl
                          key={addon.id}
                          itemName={item.name}
                          addon={addon}
                          onAddonChange={(itemName, addonId, qty) =>
                            updateAddOnQuantity(itemName, addonId, qty)
                          }
                        />
                      ))}
                    </div>
                  )}

                  {/* Modifier Controls */}
                  {showModifiers && (
                    <div
                      id={`modifiers-${item.name}`}
                      className="pl-3 mt-2 space-y-3"
                      aria-live="polite"
                    >
                      {item.modifierGroups.map((group) => (
                        <div key={group.id}>
                          <p className="font-semibold text-sm">{group.name}</p>
                          {(group.options || []).map((opt) => {
                            const isSelected = (
                              group.selectedOptions || []
                            ).some((sel) => sel.id === opt.id);
                            return (
                              <ModifierOptionRadio
                                key={opt.id}
                                itemName={item.name}
                                groupName={group.name}
                                option={opt}
                                isSelected={isSelected}
                                onSelect={() =>
                                  selectModifierOption(
                                    item.name,
                                    group.name,
                                    opt.id
                                  )
                                }
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="border-t px-4 py-4 bg-card shadow-inner">
            <div className="flex justify-between text-sm font-semibold mb-3">
              <span>Total</span>
              <span>{totalAmount.toFixed(2)} Br</span>
            </div>
            <Button
              className={`w-full py-3 rounded-xl font-semibold text-sm transition ${
                selectedTable
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : "bg-primary hover:bg-primary/90 text-white"
              }`}
              onClick={handlePlaceOrder}
              disabled={false}
            >
              {isDeliveryMode
                ? "Place Order"
                : selectedTable
                  ? `Submit Order for Table: ${selectedTable.name}`
                  : "Assign Table"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
