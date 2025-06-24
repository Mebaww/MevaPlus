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
    <div className="fixed bottom-16 right-4 left-4 sm:left-auto sm:bottom-auto sm:top-16 sm:right-0 z-40 bg-white rounded-2xl shadow-xl border border-neutral-200 flex flex-col w-auto sm:w-[260px] max-h-[70vh] overflow-hidden">
   
      <div className="px-4 py-3 border-b border-neutral-200">
        <h2 className="text-base font-semibold text-gray-800">Current Order</h2>
      </div>

      {/* Order Items */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {items.map((item, idx) => (
          <div
            key={idx}
            className="flex justify-between items-center bg-neutral-100 px-3 py-2 rounded-lg"
          >
            <div>
              <p className="font-medium text-gray-700 text-sm">{item.name}</p>
              <p className="text-xs text-gray-500">
                {item.quantity} × {item.price.toFixed(2)} Birr
              </p>
            </div>
            <p className="font-semibold text-gray-700 text-sm">
              {(item.quantity * item.price).toFixed(2)} Br
            </p>
          </div>
        ))}
      </div>

      <div className="px-4 py-3 border-t border-neutral-200 bg-white">
        <div className="flex justify-between text-sm font-semibold text-gray-800 mb-3">
          <span>Total</span>
          <span>{total.toFixed(2)} Birr</span>
        </div>
        <button
          onClick={() => router.push("/tables")}
          className="w-full py-2 rounded-xl bg-primary text-white text-sm font-medium hover:bg-primary/90 transition"
        >
          Assign Table
        </button>
      </div>
    </div>
  );
};

export default CartDrawer;
