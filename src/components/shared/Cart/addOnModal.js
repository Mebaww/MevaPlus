"use client";

import { useState } from "react";
import axios from "axios";

export default function AddOnModal({ orderId, dish, onClose }) {
  const [addons, setAddons] = useState(
    dish.addOns.map((a) => ({ ...a, quantity: 0 }))
  );
  const [loading, setLoading] = useState(false);

  const updateQty = (index, delta) => {
    setAddons((prev) =>
      prev.map((a, i) =>
        i === index ? { ...a, quantity: Math.max(0, a.quantity + delta) } : a
      )
    );
  };

 const handleSubmit = async () => {
  const selected = addons.filter((a) => a.quantity > 0);
  console.log("Submitting add-ons:", selected);

  if (selected.length === 0) {
    onClose();
    return;
  }

  setLoading(true);
  try {
    const res = await axios.post("/api/order/addOns", {
      orderId,
      dishId: dish.id,
      addOns: selected,
    });
    console.log("API response:", res.data);
    if (res.data.success) {
      onClose();
    } else {
      alert("Error submitting add-ons");
    }
  } catch (e) {
    console.error(e);
    alert("Server error");
  } finally {
    setLoading(false);
  }
};


  return (
    <div className="fixed inset-0 z-[2000] bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl p-5 w-full max-w-sm space-y-4 shadow-xl">
        <h2 className="text-lg font-semibold">Add-ons for {dish.name}</h2>

        <div className="space-y-2 max-h-64 overflow-y-auto">
          {addons.map((addon, index) => (
            <div
              key={addon.name}
              className="flex justify-between items-center border-b border-gray-200 pb-2"
            >
              <span className="text-sm">
                {addon.name} ({addon.price.toFixed(2)} Br)
              </span>
              <div className="flex gap-2 items-center">
                <button
                  onClick={() => updateQty(index, -1)}
                  disabled={addons[index].quantity === 0 || loading}
                  className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50"
                >
                  -
                </button>
                <span className="min-w-[20px] text-center">{addon.quantity}</span>
                <button
                  onClick={() => updateQty(index, 1)}
                  disabled={loading}
                  className="px-3 py-1 bg-gray-200 rounded"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 bg-primary text-white rounded hover:bg-primary/90"
          >
            {loading ? "Submitting..." : "Submit"}
          </button>
        </div>
      </div>
    </div>
  );
}
