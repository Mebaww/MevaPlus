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

  const items = Object.values(cart);
  const pathname = usePathname();
  const isDelivery = pathname === "/dashboard/waiter/delivery";

  const total = items.reduce((sum, item) => {
    const addOnsTotal = (item.addOns || []).reduce(
      (a, addon) => a + addon.price * (addon.quantity || 0),
      0
    );
    return sum + item.price * item.quantity + addOnsTotal;
  }, 0);

  const router = useRouter();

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
      router.push("/dashboard/waiter/tables");
      return;
    }
    const orderItems = items.map(
      ({ name, quantity, price, note, addOns, dishId }) => ({
        dishId,
        name,
        quantity,
        price,
        ...(isDelivery ? {} : { note: note || "" }),
        addOns: (addOns || []).filter((a) => a.quantity > 0),
      })
    );

    const order = {
      type: isDelivery ? "delivery" : "dine_in",
      tableId: isDelivery ? null : selectedTable?.id,
      businessId: user.businessId,

      guests: 1,
      userId: user.id,
      total,
      items: orderItems,
    };

    try {
      const { data } = await axios.post("/api/order/create", order);
      if (data.success) {
        clearCart();
        router.push("/dashboard/waiter");
      } else {
        console.error("Axios Error", data.error);
      }
    } catch (error) {
      console.error("Axios Error", error);
    }

    clearCart();
    router.push("/dashboard/waiter");
  };
  return (
    <>
      <aside className="md:w-[240px] md:h-[calc(100vh-1rem)] lg:h-screen lg:w-[270px] bg-white border-l border-gray-200 shadow-xl fixed top-0 right-0 z-50 flex flex-col rounded-l-3xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 bg-white">
          <h2 className="text-lg font-semibold text-primary">Current Order</h2>
        </div>

        {/* Order Items */}
        <div className="flex-1 overflow-y-auto px-2 py-3 space-y-3 bg-neutral-50">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="bg-white border border-neutral-200 p-3 rounded-xl shadow-md space-y-2 relative"
            >
              <div className="flex justify-between items-start gap-4">
                {/* Left Column: Dish & Add-ons */}
                <div className="flex-1">
                  <p className="font-medium text-gray-800">{item.name}</p>
                  <p className="text-xs text-gray-500">
                    {item.quantity} × {item.price.toFixed(2)} Birr
                  </p>

                  {/* Add-ons List */}
                  {item.addOns?.some((a) => a.quantity > 0) && (
                    <div className="mt-1 text-xs text-gray-600 space-y-1">
                      {item.addOns
                        .filter((a) => a.quantity > 0)
                        .map((a, idx) => (
                          <p key={idx}>
                            ↳ {a.name} x{a.quantity} (
                            {(a.price * a.quantity).toFixed(2)} Br)
                          </p>
                        ))}
                    </div>
                  )}

                  {/* Note */}
                  {item.note && (
                    <p className="text-[11px] text-gray-500 italic mt-1">
                      📝 {item.note}
                    </p>
                  )}
                </div>

                {/* Right Column: Price */}
                <div className="text-right text-sm font-semibold text-gray-800 whitespace-nowrap">
                  <p>{(item.price * item.quantity).toFixed(2)} Br</p>
                  {item.addOns?.some((a) => a.quantity > 0) && (
                    <p className="text-xs text-accent font-medium">
                      +{" "}
                      {item.addOns
                        .reduce((sum, a) => sum + a.price * a.quantity, 0)
                        .toFixed(2)}{" "}
                      Br
                    </p>
                  )}
                </div>
              </div>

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
                  {item.addOns && item.addOns.length > 0 && (
                    <button
                      onClick={() => toggleExpand(item.name)}
                      className="text-xs text-primary flex items-center gap-1"
                    >
                      <ChevronDown
                        size={14}
                        className={expandedItems[item.name] ? "rotate-180" : ""}
                      />
                      Add-ons
                    </button>
                  )}
                </div>
              </div>

              {/* Add-ons list when expanded */}
              {expandedItems[item.name] && item.addOns && (
                <div className="mt-2 space-y-2 border-t border-gray-200 pt-2">
                  {item.addOns.map((addon, i) => (
                    <AddonControl
                      key={i}
                      itemName={item.name}
                      addon={addon}
                      onAddonChange={(addonName, quantity) =>
                        updateAddOnQuantity(item.name, addonName, quantity)
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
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
