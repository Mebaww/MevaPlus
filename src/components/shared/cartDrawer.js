"use client";

import { useCartStore } from "@/lib/store/cart";
import { useRouter } from "next/navigation";
import React from "react";

const CartDrawer = () => {
  const cart = useCartStore((state) => state.cart);
  const items = Object.values(cart);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const router = useRouter();

  if (items.length === 0) return null;

  return (
    <div className="w-[280px] bg-white h-full border-l border-neutral-200 flex flex-col shadow-lg fixed top-0 right-0 z-40 rounded-l-3xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-200">
        <h2 className="text-lg font-semibold text-gray-800">Current Order</h2>
      </div>

      {/* Order Items */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {items.map((item, idx) => (
          <div
            key={idx}
            className="flex justify-between items-center bg-neutral-100/70 px-3 py-2 rounded-xl"
          >
            <div>
              <p className="font-medium text-gray-700">{item.name}</p>
              <p className="text-xs text-gray-500">
                {item.quantity} × {item.price.toFixed(2)} Birr
              </p>
            </div>
            <p className="font-semibold text-gray-700">
              {(item.quantity * item.price).toFixed(2)} Br
            </p>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-neutral-200">
        <div className="flex justify-between text-sm font-semibold text-gray-800 mb-3">
          <span>Total</span>
          <span>{total.toFixed(2)} Birr</span>
        </div>
        <button
          onClick={() => router.push("/tables")}
          className="w-full py-2 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition"
        >
          Assign Table
        </button>
      </div>
    </div>
  );
};

export default CartDrawer;
