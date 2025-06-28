"use client";

import { useState } from "react";
import { useCartStore } from "@/lib/store/cart";
import {
  X, ShoppingCart, Plus, Minus, Trash, StickyNote, ChevronDown, ChevronUp,
} from "lucide-react";
import { useSpring, animated } from "@react-spring/web";
import { useRouter } from "next/navigation";
import Modal from "../shared/Cart/Modal";

export default function MobileCart() {
  const [expanded, setExpanded] = useState(false);
  const [noteModalItem, setNoteModalItem] = useState(null);
  const [expandedAddOns, setExpandedAddOns] = useState({});

  const cart = useCartStore((s) => s.cart);
  const increaseQuantity = useCartStore((s) => s.addToCart);
  const decreaseQuantity = useCartStore((s) => s.removeFromCart);
  const toggleAddOn = useCartStore((s) => s.toggleAddOn);
  const clearCart = useCartStore((s) => s.clearCart);
  const updateNote = useCartStore((s) => s.updateNote);
  const selectedTable = useCartStore((s) => s.selectedTable);
  const router = useRouter();

  const items = Object.values(cart);
  const total = items.reduce((sum, item) => {
    const addOnsTotal = (item.addOns || []).reduce(
      (addonSum, addon) => addonSum + (addon.price || 0),
      0
    );
    return sum + (item.price + addOnsTotal) * item.quantity;
  }, 0);

  const slideUp = useSpring({
    transform: expanded ? `translateY(0%)` : `translateY(100%)`,
  });

  const toggleAddOnExpand = (name) => {
    setExpandedAddOns((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const handleAssignClick = () => {
    if (!selectedTable) {
      router.push("/tables");
      return;
    }

    const order = {
      tableId: selectedTable,
      items: items.map(({ name, quantity, price, note, addOns }) => ({
        name,
        quantity,
        price,
        note: note || "",
        addOns: addOns || [],
      })),
      total,
      createdAt: new Date().toISOString(),
    };

    console.log("🧾 Order:", order);
    alert("Order placed!");
    router.push("/");
    clearCart();
  };

  if (items.length === 0) return null;

  return (
    <>
      {!expanded && (
        <button
          onClick={() => setExpanded(true)}
          className="fixed bottom-20 right-4 z-[9999] bg-primary text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2 hover:bg-primary/90 transition-all"
        >
          <ShoppingCart className="w-5 h-5" />
          <span className="text-sm font-semibold">{total.toFixed(2)} Br</span>
        </button>
      )}

      <animated.div
        style={slideUp}
        className="fixed inset-0 bg-white z-[9999] flex flex-col rounded-t-3xl shadow-2xl"
      >
        <div className="flex justify-between items-center px-4 py-3 border-b shadow-sm">
          <h2 className="text-lg font-bold text-primary">Current Order</h2>
          <button onClick={() => setExpanded(false)} className="text-gray-600 hover:text-gray-800">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {items.map((item, idx) => {
            const isExpanded = expandedAddOns[item.name];
            return (
              <div key={idx} className="bg-gray-50 rounded-xl p-3 shadow-sm space-y-2">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium text-gray-800">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      {item.price?.toFixed(2)} Br × {item.quantity}
                    </p>
                    {item.note && (
                      <p className="text-[11px] text-gray-600 italic mt-1">📝 {item.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => decreaseQuantity(item.name)} className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300">
                      <Minus className="w-4 h-4 text-gray-600" />
                    </button>
                    <span className="text-sm font-semibold">{item.quantity}</span>
                    <button onClick={() => increaseQuantity({ ...item })} className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300">
                      <Plus className="w-4 h-4 text-gray-600" />
                    </button>
                    <button onClick={() => decreaseQuantity(item.name)} className="ml-2 text-red-400 hover:text-red-600">
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex justify-between text-xs text-primary font-medium">
                  <button onClick={() => setNoteModalItem(item)} className="flex items-center gap-1">
                    <StickyNote size={14} />
                    Add Note
                  </button>
                  {item.addOns && item.addOns.length > 0 && (
                    <button onClick={() => toggleAddOnExpand(item.name)} className="flex items-center gap-1">
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      Add-ons
                    </button>
                  )}
                </div>

                {/* Add-ons List */}
                {isExpanded && (
                  <div className="pl-3 mt-2 space-y-1">
                    {item.addOns.map((addOn, aIdx) => {
                      const isSelected = item.addOns?.some((a) => a.name === addOn.name);
                      return (
                        <div key={aIdx} className="flex justify-between text-sm items-center">
                          <span className="text-gray-700">{addOn.name}</span>
                          <div className="flex gap-2 items-center">
                            <span className="text-xs text-gray-500">{addOn.price} Br</span>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() =>
                                toggleAddOn(item.name, addOn.name, addOn.price)
                              }
                              className="accent-primary"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t px-4 py-4 bg-white shadow-inner">
          <div className="flex justify-between text-sm font-semibold mb-3">
            <span>Total</span>
            <span>{total.toFixed(2)} Br</span>
          </div>
          <button
            className="w-full bg-primary text-white py-3 rounded-xl font-semibold text-sm"
            onClick={handleAssignClick}
          >
            {selectedTable ? `Table ${selectedTable}` : "Assign Table"}
          </button>
        </div>
      </animated.div>

      {/* Note Modal */}
      {noteModalItem && (
        <Modal
          title={`Note for ${noteModalItem.name}`}
          initialNote={noteModalItem.note || ""}
          onClose={() => setNoteModalItem(null)}
          onSave={(note) => {
            updateNote(noteModalItem.name, note);
            setNoteModalItem(null);
          }}
        />
      )}
    </>
  );
}
