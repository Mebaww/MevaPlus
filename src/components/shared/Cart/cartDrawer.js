"use client";

import { useCartStore } from "@/lib/store/cart";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { Minus, Plus, StickyNote, ChevronDown } from "lucide-react";
import Modal from "./Modal";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import AddonControl from "./addOnControl";
import axios from "axios";
import toast from "react-hot-toast";
import ModifierOptionRadio from "./modifiersRadio";
import { useSocket } from "@/hooks/use-socket";

const CartDrawer = () => {
  const cart = useCartStore((state) => state.cart);
  const addToCart = useCartStore((state) => state.addToCart);
  const removeFromCart = useCartStore((state) => state.removeFromCart);
  const updateNote = useCartStore((state) => state.updateNote);
  const updateAddOnQuantity = useCartStore(
    (state) => state.updateAddOnQuantity
  );
  const selectedTable = useCartStore((state) => state.selectedTable);
  const clearCart = useCartStore((state) => state.clearCart);
  const { data: session } = useSession();
  const user = session?.user;
  const businessId = session?.user.businessId;
  const items = Object.values(cart);
  const pathname = usePathname();
  const isDelivery = pathname === "/waiter/delivery";
  const { socket, isConnected } = useSocket(businessId);
  const [loading, setIsLoading] = useState(false);

  // Calculate total price including modifiers and add-ons
  const total = items.reduce((sum, item) => {
    const basePrice = item.price * item.quantity;

    const addOnsTotal = (item.directAddOns || []).reduce(
      (acc, addon) => acc + addon.price * (addon.quantity || 0),
      0
    );

    const modifiersTotal = (item.modifierGroups || []).reduce(
      (groupSum, group) => {
        const optionsTotal = (group.selectedOptions || []).reduce(
          (optSum, opt) => optSum + opt.price * (opt.quantity || 0),
          0
        );
        return groupSum + optionsTotal;
      },
      0
    );

    return sum + basePrice + addOnsTotal + modifiersTotal;
  }, 0);

  const router = useRouter();

  // Local state for note modal and expanded items toggle
  const [noteModalItem, setNoteModalItem] = useState(null);
  const [expandedItems, setExpandedItems] = useState({});

  if (items.length === 0) return null;

  const toggleExpand = (itemName) => {
    setExpandedItems((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };
  const handleAssignClick = async () => {
    if (!selectedTable && !isDelivery) {
      router.push("/waiter/tables");
      return;
    }
    const orderItems = items.map(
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
          basePrice,
          addOnsTotal,
          modifiersTotal,
          totalPrice,
          ...(isDelivery ? {} : { note: note || "" }),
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
      type: isDelivery ? "delivery" : "dine_in",
      tableId: isDelivery ? null : selectedTable?.id,
      businessId,
      guests: 1,
      userId: user.id,
      total,
      items: orderItems,
    };

    try {
      setIsLoading(true);
      const { data } = await axios.post("/api/order/create", orderPayload);

      if (data.success) {
        toast.success("Order placed successfully!");
        if (isConnected) {
          socket.emit("order-placed", { order: data.order, room: businessId });
        } else {
          console.warn("Socket not connected, real-time update was skipped.");
        }
        clearCart();
        router.push("/waiter");
      } else {
        toast.error(data.error || "Failed to place order.");
        console.error("API error:", data.error);
      }
    } catch (error) {
      toast.error("An error occurred while placing the order.");
      console.error("Axios error:", error);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <>
      <aside className="md:w-[220px] md:h-[calc(100vh-1rem)] lg:h-screen lg:w-[280px] max-h-[90vhs] bg-card border-l fixed top-0 right-0 z-50 flex flex-col rounded-l-3xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b bg-card">
          <h2 className="text-lg font-semibold text-card-foreground">
            Current Order
          </h2>
        </div>

        {/* Order Items List */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-3 bg-background">
          {items.map((item, idx) => {
            const basePrice = item.price * item.quantity;
            const selectedAddons = (item.directAddOns || []).filter(
              (a) => a.quantity > 0
            );

            const selectedModifiers = (item.modifierGroups || []).flatMap(
              (group) =>
                (group.selectedOptions || []).filter((opt) => opt.quantity > 0)
            );

            const addOnsTotal = selectedAddons.reduce(
              (acc, addon) => acc + addon.price * addon.quantity,
              0
            );

            const modifiersTotal = selectedModifiers.reduce(
              (acc, opt) => acc + opt.price * opt.quantity,
              0
            );

            const totalPrice = basePrice + addOnsTotal + modifiersTotal;

            return (
              <div
                key={idx}
                className="bg-card border p-3 rounded-xl shadow-md space-y-2 relative"
              >
                <div className="flex justify-between items-start gap-4">
                  {/* Left Column: Dish name, quantity */}
                  <div className="flex-1">
                    <p className="font-medium text-card-foreground">
                      {item.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity} × {item.price.toFixed(2)} Birr
                    </p>

                    {/* Note */}
                    {item.note && (
                      <p className="text-[11px] text-card-foreground italic mt-1">
                        📝 {item.note}
                      </p>
                    )}
                  </div>

                  {/* Right Column: Total price */}
                  <div className="text-right text-sm font-semibold text-popover-foreground whitespace-nowrap">
                    <p>{totalPrice.toFixed(2)} Br</p>
                    {(addOnsTotal > 0 || modifiersTotal > 0) && (
                      <p className="text-xs text-secondary font-medium">
                        + {(addOnsTotal + modifiersTotal).toFixed(2)} Br
                      </p>
                    )}
                  </div>
                </div>

                {/* Detailed cost breakdown */}
                {(selectedAddons.length > 0 || selectedModifiers.length > 0) && (
                  <div className="mt-2 pt-2 border-t">
                    {/* Modifiers Section */}
                    {selectedModifiers.length > 0 && (
                      <div className="text-xs text-card-foreground">
                        <p className="font-semibold text-sm mb-1">Modifiers: {modifiersTotal.toFixed(2)} Br</p>
                        <ul className="list-disc ml-5 space-y-1">
                          {selectedModifiers.map((opt, i) => (
                            <li key={i}>
                              <span className="text-secondary font-medium">{opt.name}</span>
                              {opt.quantity > 1 && ` x${opt.quantity}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Add-ons Section */}
                    {selectedAddons.length > 0 && (
                      <div className="text-xs text-card-foreground mt-2">
                        <p className="font-semibold text-sm mb-1">Add-ons: {addOnsTotal.toFixed(2)} Br</p>
                        <ul className="list-disc ml-5 space-y-1">
                          {selectedAddons.map((addon, i) => (
                            <li key={i}>
                              <span className="text-secondary font-medium">{addon.name}</span>
                              {addon.quantity > 1 && ` x${addon.quantity}`}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Quantity Controls and Note / Options Buttons */}
                <div className="flex justify-between items-center">
                  <div className="flex gap-2">
                    <button
                      onClick={() => removeFromCart(item.name)}
                      className="px-2 py-1 border cursor-pointer rounded-full bg-card "
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm text-muted-foreground font-medium">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => addToCart(item)}
                      className="px-2 py-1 border cursor-pointer rounded-full bg-card "
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <div className="flex gap-2 items-center relative">
                    <button
                      onClick={() => setNoteModalItem(item)}
                      className="text-xs text-primary dark:text-secondary flex items-center gap-1"
                    >
                      <StickyNote size={14} />
                      Add Note
                    </button>
                    {(item.directAddOns?.length > 0 ||
                      item.modifierGroups?.length > 0) && (
                      <button
                        onClick={() => toggleExpand(item.name)}
                        className="text-xs text-card-foreground flex items-center gap-1"
                      >
                        <ChevronDown
                          size={14}
                          className={expandedItems[item.name] ? "rotate-180" : ""}
                        />
                        Options
                      </button>
                    )}
                  </div>
                </div>

                {/* Expanded Controls for Add-ons and Modifiers */}
                {expandedItems[item.name] && (
                  <div className="mt-2 space-y-2 border-t pt-2">
                    {/* Modifier Groups and Options */}
                    {item.modifierGroups?.map((group, gi) => (
                      <div key={gi} className="mb-2 mt-1">
                        <p className="font-semibold text-sm text-muted-foreground">{group.name}</p>
                        {(group.options || []).map((opt, oi) => {
                          const isSelected = (group.selectedOptions || []).some(
                            (sel) => sel.id === opt.id
                          );
                          return (
                            <ModifierOptionRadio
                              key={oi}
                              itemName={item.name}
                              groupName={group.name}
                              option={opt}
                              isSelected={isSelected}
                              onSelect={(itemName, groupName, optionId) =>
                                useCartStore
                                  .getState()
                                  .selectModifierOption(
                                    itemName,
                                    groupName,
                                    optionId
                                  )
                              }
                            />
                          );
                        })}
                      </div>
                    ))}

                    {/* Direct Add-ons controls */}
                    {item.directAddOns?.length > 0 && (
                      <div>
                        <p className="font-semibold text-sm">Add-ons</p>
                        {item.directAddOns.map((addon, i) => (
                          <AddonControl
                            key={i}
                            itemName={item.name}
                            addon={addon}
                            onAddonChange={(itemName, addonId, quantity) =>
                              updateAddOnQuantity(itemName, addonId, quantity)
                            }
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer with total and submit button */}
        <div className="px-5 py-4 border-t bg-card">
          <div className="flex justify-between text-sm font-semibold text-foreground mb-3">
            <span>Total</span>
            <span>{total.toFixed(2)} Birr</span>
          </div>
          <button
            onClick={handleAssignClick}
            className={`w-full py-2.5 rounded-xl font-semibold bg-primary text-sm transition ${
              selectedTable
                ? "bg-green-600 hover:bg-green-700 text-white"
                : "bg-cardfotext-card-foreground hover:bg-cardfotext-card-foreground/90 text-white"
            }`}
          >
            {isDelivery
              ? "Place Order"
              : selectedTable
              ? `Submit Order for Table: ${selectedTable.name}`
              : "Assign Table"}
          </button>
        </div>
      </aside>

      {/* Note Modal */}
      {noteModalItem && (
        <Modal
          title={`Note for ${noteModalItem.name}`}
          onClose={() => setNoteModalItem(null)}
          onSave={(note) => {
            updateNote(noteModalItem.name, note);
            setNoteModalItem(null);
          }}
          initialNote={noteModalItem.note || ""}
        />
      )}
    </>
  );
};

export default CartDrawer;