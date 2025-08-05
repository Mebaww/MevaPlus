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

    // Build order items payload with modifiers and add-ons selected only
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
    const { data } = await axios.post("/api/order/create", orderPayload);

    if (data.success) {
      toast.success("Order placed successfully!");
      
      // Use the isConnected flag to reliably send the real-time event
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
      router.push("/waiter");
    } else {
      toast.error(data.error || "Failed to place order.");
      console.error("API error:", data.error);
    }
  } catch (error) {
    toast.error("An error occurred while placing the order.");
    console.error("Axios error:", error);
  } finally {
    // setIsLoading(false);
  }
};
  return (
    <>
      <aside className="md:w-[240px] md:h-[calc(100vh-1rem)] lg:h-screen lg:w-[270px] bg-white border-l border-gray-200 shadow-xl fixed top-0 right-0 z-50 flex flex-col rounded-l-3xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 bg-white">
          <h2 className="text-lg font-semibold text-primary">Current Order</h2>
        </div>

        {/* Order Items List */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-3 bg-neutral-50">
          {items.map((item, idx) => {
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

            const totalPrice = basePrice + addOnsTotal + modifiersTotal;

            return (
              <div
                key={idx}
                className="bg-white border border-neutral-200 p-3 rounded-xl shadow-md space-y-2 relative"
              >
                <div className="flex justify-between items-start gap-4">
                  {/* Left Column: Dish name, quantity and modifiers */}
                  <div className="flex-1">
                    <p className="font-medium text-gray-800">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      {item.quantity} × {item.price.toFixed(2)} Birr
                    </p>

                    {/* Modifier Groups */}
                    {item.modifierGroups?.map((group, gi) => (
                      <div key={gi} className="mb-2 mt-1">
                        <p className="font-semibold text-sm">{group.name}</p>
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

                    {/* Expanded Add-ons List */}
                    {expandedItems[item.name] &&
                      item.directAddOns?.some((a) => a.quantity > 0) && (
                        <div className="mt-1 text-xs text-gray-600 space-y-1 ml-3">
                          <span className="font-semibold">
                            Add-ons Selected:
                          </span>
                          <ul className="list-disc ml-5">
                            {item.directAddOns
                              .filter((a) => a.quantity > 0)
                              .map((a, idx) => (
                                <li key={idx}>
                                  {a.name} x{a.quantity} (+
                                  {(a.price * a.quantity).toFixed(2)} Br)
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}

                    {/* Note */}
                    {item.note && (
                      <p className="text-[11px] text-gray-500 italic mt-1">
                        📝 {item.note}
                      </p>
                    )}
                  </div>

                  {/* Right Column: Total price */}
                  <div className="text-right text-sm font-semibold text-gray-800 whitespace-nowrap">
                    <p>{totalPrice.toFixed(2)} Br</p>
                    {(addOnsTotal > 0 || modifiersTotal > 0) && (
                      <p className="text-xs text-accent font-medium">
                        + {(addOnsTotal + modifiersTotal).toFixed(2)} Br
                      </p>
                    )}
                  </div>
                </div>

                {/* Quantity Controls and Note / Options Buttons */}
                <div className="flex justify-between items-center">
                  <div className="flex gap-2">
                    <button
                      onClick={() => removeFromCart(item.name)}
                      className="px-2 py-1 rounded-full bg-gray-100 hover:bg-gray-200"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm font-medium">{item.quantity}</span>
                    <button
                      onClick={() => addToCart(item)}
                      className="px-2 py-1 rounded-full bg-gray-100 hover:bg-gray-200"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  <div className="flex gap-2 items-center relative">
                    <button
                      onClick={() => setNoteModalItem(item)}
                      className="text-xs text-primary flex items-center gap-1"
                    >
                      <StickyNote size={14} />
                      Add Note
                    </button>

                    {(item.directAddOns?.length > 0 ||
                      item.modifierGroups?.length > 0) && (
                      <button
                        onClick={() => toggleExpand(item.name)}
                        className="text-xs text-primary flex items-center gap-1"
                      >
                        <ChevronDown
                          size={14}
                          className={
                            expandedItems[item.name] ? "rotate-180" : ""
                          }
                        />
                        Options
                      </button>
                    )}
                  </div>
                </div>

                {/* Expanded Add-ons Controls */}
                {expandedItems[item.name] && (
                  <div className="mt-2 space-y-2 border-t border-gray-200 pt-2">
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

                    {/* Modifier controls could be added here if needed */}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer with total and submit button */}
        <div className="px-5 py-4 border-t border-gray-200 bg-white">
          <div className="flex justify-between text-sm font-semibold text-gray-800 mb-3">
            <span>Total</span>
            <span>{total.toFixed(2)} Birr</span>
          </div>
          <button
            onClick={handleAssignClick}
            className={`w-full py-2.5 rounded-xl font-semibold text-sm transition ${
              selectedTable
                ? "bg-green-600 hover:bg-green-700 text-white"
                : "bg-primary hover:bg-primary/90 text-white"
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
