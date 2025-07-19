"use client";

import { useState } from "react";
import { useCartStore } from "@/lib/store/cart";
import {
  X, ShoppingCart, Plus, Minus, Trash, StickyNote,
  ChevronDown, ChevronUp,
} from "lucide-react";

import Modal from "../shared/Cart/Modal";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import AddonControl from "../shared/Cart/addOnControl";

export default function MobileCart() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [noteTargetItem, setNoteTargetItem] = useState(null);
  const [visibleAddOns, setVisibleAddOns] = useState({});

  const {
    cart,
    addToCart,
    removeFromCart,
    updateNote,
    updateAddOnQuantity,
    clearCart,
    selectedTable,
    clearSelectedTable
  } = useCartStore();

  const router = useRouter();
  const pathname = usePathname();
  const isDeliveryMode = pathname === "/delivery";
  const { data: session } = useSession();
  const user = session?.user;

  const cartItems = Object.values(cart);

  const totalAmount = cartItems.reduce((sum, item) => {
    const addOnsTotal = (item.addOns || []).reduce(
      (addonSum, a) => addonSum + a.price * (a.quantity || 0), 0
    );
    return sum + item.price * item.quantity + addOnsTotal;
  }, 0);

  const toggleAddOnVisibility = (itemName) => {
    setVisibleAddOns((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };

  const handlePlaceOrder = async () => {
    if (!user) return router.push("/login");

    if (!isDeliveryMode && !user.businessId) {
      console.error("Missing business ID");
      return;
    }

    if (!isDeliveryMode && !selectedTable) {
      return router.push("/waiter/tables");
    }

    if (cartItems.length === 0) return;

    const formattedItems = cartItems.map(({ name, quantity, price, note, addOns, dishId }) => ({
      dishId,
      name,
      quantity,
      price,
      note: isDeliveryMode ? undefined : note || "",
      addOns: (addOns || []).filter(a => a.quantity > 0).map(({ name, price, quantity }) => ({
        name,
        price,
        quantity,
      })),
    }));

    const order = {
      type: isDeliveryMode ? "delivery" : "dine_in",
      tableId: isDeliveryMode ? null : selectedTable?.id,
      businessId: user.businessId,
      guests: 1,
      userId: user.id,
      total: totalAmount,
      items: formattedItems,
    };

    try {
      const res = await axios.post("/api/order/create", order);
      if (res.data.success) {
        clearCart();
        clearSelectedTable(); 
        router.push("/waiter");
      } else {
        console.error("Order failed:", res.data.error);
      }
    } catch (error) {
      console.error("Request error:", error);
    }
  };

  const removeItemCompletely = (name) => {
    while (cart[name]) removeFromCart(name);
  };

  if (cartItems.length === 0) return null;

  return (
    <>
      {!isExpanded && (
        <button
          onClick={() => setIsExpanded(true)}
          className="fixed bottom-20 right-4 z-[1500] bg-primary text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2"
        >
          <ShoppingCart className="w-5 h-5" />
          <span className="text-sm font-semibold">{totalAmount.toFixed(2)} Br</span>
        </button>
      )}

      {isExpanded && (
        <div className="fixed inset-0 bg-white z-[9999] flex flex-col rounded-t-3xl shadow-2xl">
          {/* Header */}
          <div className="flex justify-between items-center px-4 py-3 border-b shadow-sm">
            <h2 className="text-lg font-bold text-primary">Current Order</h2>
            <button onClick={() => setIsExpanded(false)}>
              <X className="w-6 h-6 text-gray-600" />
            </button>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {cartItems.map((item) => {
              const showAddOns = visibleAddOns[item.name];
              return (
                <div key={item.name} className="bg-gray-50 rounded-xl p-3 shadow-sm space-y-2">
                  {/* Item Header */}
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-gray-800">{item.name}</p>
                      <p className="text-xs text-gray-500">
                        {item.price.toFixed(2)} Br × {item.quantity}
                      </p>
                      {item.note && (
                        <p className="text-[11px] text-gray-600 italic mt-1">📝 {item.note}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => removeFromCart(item.name)} className="p-1 bg-neutral-200 rounded-full">
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-semibold">{item.quantity}</span>
                      <button onClick={() => addToCart(item)} className="p-1 bg-neutral-200 rounded-full">
                        <Plus className="w-4 h-4" />
                      </button>
                      <button onClick={() => removeItemCompletely(item.name)} className="text-red-400 ml-2">
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex justify-between text-xs text-primary font-medium">
                    <button onClick={() => setNoteTargetItem(item)} className="flex items-center gap-1">
                      <StickyNote size={14} />
                      Add Note
                    </button>
                    {(item.addOns?.length ?? 0) > 0 && (
                      <button onClick={() => toggleAddOnVisibility(item.name)} className="flex items-center gap-1">
                        {showAddOns ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        Add-ons
                      </button>
                    )}
                  </div>

                  {/* Add-ons */}
                  {showAddOns && (
                    <div className="pl-3 mt-2 space-y-1">
                      {item.addOns.map((addon) => (
                        <AddonControl
                          key={addon.name}
                          itemName={item.name}
                          addon={addon}
                          onAddonChange={(addonName, qty) =>
                            updateAddOnQuantity(item.name, addonName, qty)
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="border-t px-4 py-4 bg-white shadow-inner">
            <div className="flex justify-between text-sm font-semibold mb-3">
              <span>Total</span>
              <span>{totalAmount.toFixed(2)} Br</span>
            </div>
            <button
              className="w-full bg-primary text-white py-3 rounded-xl font-semibold text-sm"
              onClick={handlePlaceOrder}
            >
              {isDeliveryMode
                ? "Place Order"
                : selectedTable
                ? `Table ${selectedTable.name}`
                : "Assign Table"}
            </button>
          </div>
        </div>
      )}

      {/* Note Modal */}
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
    </>
  );
}
