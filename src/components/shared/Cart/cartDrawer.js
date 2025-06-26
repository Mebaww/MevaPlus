"use client";

import { useCartStore } from "@/lib/store/cart";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { Minus, Plus, StickyNote, ChevronDown } from "lucide-react";
import Modal from "./Modal";

const CartDrawer = () => {
  const cart = useCartStore((state) => state.cart);
  const addToCart = useCartStore((state) => state.addToCart);
  const removeFromCart = useCartStore((state) => state.removeFromCart);
  const updateNote = useCartStore((state) => state.updateNote);
  const selectedTable = useCartStore((state) => state.selectedTable);
  const clearCart = useCartStore((state) => state.clearCart);
  const items = Object.values(cart);
  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const router = useRouter();

  const [noteModalItem, setNoteModalItem] = useState(null);

  if (items.length === 0) return null;
  const handleAssignClick = () => {
    if (!selectedTable) {
      router.push("/tables"); // no table selected, go select one
      return;
    }

    const items = Object.values(cart);
    const total = items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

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

    console.log("🧾 Order Placed:", order);
    alert("Order created");
    router.push("/"); // redirect to home or orders page
    clearCart(); // clear the cart after placing order
    // optionally clearCart or show confirmation here
  };

  return (
    <>
      <aside className="md:w-[240px] h-screen lg:w-[270px] bg-white border-l border-gray-200 shadow-xl fixed top-0 right-0 z-50 flex flex-col rounded-l-3xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200 bg-white">
          <h2 className="text-lg font-semibold text-primary">Current Order</h2>
        </div>

        {/* Order Items */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-neutral-50">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="bg-white border border-neutral-200 p-3 rounded-xl shadow-sm space-y-2"
            >
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-medium text-gray-800">{item.name}</p>
                  <p className="text-xs text-gray-500">
                    {item.quantity} × {item.price.toFixed(2)} Birr
                  </p>
                  {item.note && (
                    <p className="text-[11px] text-gray-600 italic mt-1">
                      📝 {item.note}
                    </p>
                  )}
                </div>
                <div className="text-sm font-semibold text-gray-700">
                  {(item.quantity * item.price).toFixed(2)} Br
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
                <div className="flex gap-2">
                  <button
                    onClick={() => setNoteModalItem(item)}
                    className="text-xs text-primary flex items-center gap-1"
                  >
                    <StickyNote size={14} />
                    Add Note
                  </button>
                  {item.addOns && item.addOns.length > 0 && (
                    <button className="text-xs text-primary flex items-center gap-1">
                      <ChevronDown size={14} />
                      Add-ons
                    </button>
                  )}
                </div>
              </div>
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
            {selectedTable ? `Table ${selectedTable}` : "Assign Table"}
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
