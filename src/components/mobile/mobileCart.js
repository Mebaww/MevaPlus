"use client";

import { useState } from "react";
import { useCartStore } from "@/lib/store/cart";
import { X, ShoppingCart, Plus, Minus, Trash } from "lucide-react";
import { useSpring, animated } from "@react-spring/web";
import { useRouter } from "next/navigation";

export default function MobileCart() {
  const [expanded, setExpanded] = useState(false);
  const cart = useCartStore((s) => s.cart);
  const increaseQuantity = useCartStore((s) => s.addToCart);
  const decreaseQuantity = useCartStore((s) => s.removeFromCart);
  const clearCart = useCartStore((s) => s.clearCart);
  const selectedTable = useCartStore((state) => state.selectedTable);
  const router = useRouter();
  const items = Object.values(cart);
  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const slideUp = useSpring({
    transform: expanded ? `translateY(0%)` : `translateY(100%)`,
  });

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
  };
  return (
    <>
      {/* Floating Cart Button */}
      {!expanded && (
        <button
          onClick={() => setExpanded(true)}
          className="fixed bottom-20 right-4 z-[9999] bg-primary text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2 hover:bg-primary/90 transition-all"
        >
          <ShoppingCart className="w-5 h-5" />
          <span className="text-sm font-semibold">{total.toFixed(2)} Br</span>
        </button>
      )}

      {/* Expanded Fullscreen Cart */}
      <animated.div
        style={slideUp}
        className="fixed inset-0 bg-white z-[9999] flex flex-col rounded-t-3xl shadow-2xl"
      >
        {/* Header */}
        <div className="flex justify-between items-center px-4 py-3 border-b shadow-sm">
          <h2 className="text-lg font-bold text-primary">Current Order</h2>
          <button
            className="text-gray-600 hover:text-gray-800"
            onClick={() => setExpanded(false)}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="bg-gray-50 rounded-xl p-3 shadow-sm flex justify-between items-center"
            >
              <div>
                <p className="font-medium text-gray-800">{item.name}</p>
                <p className="text-xs text-gray-500">
                  {item.price?.toFixed(2)} Br × {item.quantity}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => decreaseQuantity(item.name)}
                  className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300"
                >
                  <Minus className="w-4 h-4 text-gray-600" />
                </button>
                <span className="text-sm font-semibold">{item.quantity}</span>
                <button
                  onClick={() => increaseQuantity({ ...item })}
                  className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300"
                >
                  <Plus className="w-4 h-4 text-gray-600" />
                </button>
                <button
                  onClick={() => decreaseQuantity(item.name)}
                  className="ml-2 text-red-400 hover:text-red-600"
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="border-t px-4 py-4 bg-white shadow-inner">
          <div className="flex justify-between text-sm font-semibold mb-3">
            <span>Total</span>
            <span>{total.toFixed(2)} Br</span>
          </div>
          <button
            className="w-full bg-primary text-white py-3 rounded-xl font-semibold text-sm"
            onClick={handleAssignClick }
          >
            {selectedTable ? `Table ${selectedTable}` : "Assign Table"}
          </button>
        </div>
      </animated.div>
    </>
  );
}
