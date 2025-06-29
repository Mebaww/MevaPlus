"use client";

import { useState } from "react";
import { useCartStore } from "@/lib/store/cart";
import {
  X,
  ShoppingCart,
  Plus,
  Minus,
  Trash,
  StickyNote,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useSpring, animated } from "@react-spring/web";
import Modal from "../shared/Cart/Modal";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";

export default function MobileCart() {
  const [expanded, setExpanded] = useState(false);
  const [noteModalItem, setNoteModalItem] = useState(null);
  const [expandedAddOns, setExpandedAddOns] = useState({});

  const cart = useCartStore((s) => s.cart);
  const addToCart = useCartStore((s) => s.addToCart);
  const removeFromCart = useCartStore((s) => s.removeFromCart);
  const updateNote = useCartStore((s) => s.updateNote);
  const updateAddOnQuantity = useCartStore((s) => s.updateAddOnQuantity);
  const clearCart = useCartStore((s) => s.clearCart);

  const router = useRouter();
  const pathname = usePathname();
  const isDelivery = pathname === "/delivery";
  const { data: session } = useSession();
  const user = session?.user;

  const items = Object.values(cart);

  // Calculate total including add-ons with quantities
  const total = items.reduce((sum, item) => {
    const addOnsTotal = Array.isArray(item.addOns)
      ? item.addOns.reduce(
          (addonSum, addon) => addonSum + (addon.price * (addon.quantity || 0)),
          0
        )
      : 0;
    return sum + (item.price + addOnsTotal) * item.quantity;
  }, 0);

  const slideUp = useSpring({
    transform: expanded ? `translateY(0%)` : `translateY(100%)`,
  });

  const toggleAddOnExpand = (itemName) => {
    setExpandedAddOns((prev) => ({ ...prev, [itemName]: !prev[itemName] }));
  };

  const handleAssignClick = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (!isDelivery && !user.businessId) {
      console.error("User has no business ID");
      return;
    }
    if (!isDelivery && !user) {
      router.push("/tables");
      return;
    }
    if (items.length === 0) return;

    const orderItems = items.map(
      ({ name, quantity, price, note, addOns, dishId }) => ({
        dishId,
        name,
        quantity,
        price,
        ...(isDelivery ? {} : { note: note || "" }),
        addOns: Array.isArray(addOns)
          ? addOns.filter((a) => a.quantity > 0).map(({ name, price, quantity }) => ({
              name,
              price,
              quantity,
            }))
          : [],
      })
    );

    const order = {
      type: isDelivery ? "delivery" : "dine_in",
      tableId: isDelivery ? null : user.selectedTable,
      businessId: user.businessId,
      status: "pending",
      guests: 1,
      userId: user.id,
      total,
      items: orderItems,
    };

    try {
      const { data } = await axios.post("/api/order/create", order);
      if (data.success) {
        clearCart();
        router.push("/");
      } else {
        console.error("Axios Error", data.error);
      }
    } catch (error) {
      console.error("Axios Error", error);
    }
  };

  if (items.length === 0) return null;

  return (
    <>
      {!expanded && (
        <button
          onClick={() => setExpanded(true)}
          className="fixed bottom-20 right-4 z-[1500] bg-primary text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2 hover:bg-primary/90 transition-all"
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
          <button
            onClick={() => setExpanded(false)}
            className="text-gray-600 hover:text-gray-800"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {items.map((item) => {
            const isExpanded = expandedAddOns[item.name];
            return (
              <div
                key={item.name}
                className="bg-gray-50 rounded-xl p-3 shadow-sm space-y-2"
              >
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium text-gray-800">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      {item.price.toFixed(2)} Br × {item.quantity}
                    </p>
                    {item.note && (
                      <p className="text-[11px] text-gray-600 italic mt-1">
                        📝 {item.note}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => removeFromCart(item.name)}
                      className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300"
                      aria-label={`Decrease quantity of ${item.name}`}
                    >
                      <Minus className="w-4 h-4 text-gray-600" />
                    </button>
                    <span className="text-sm font-semibold">{item.quantity}</span>
                    <button
                      onClick={() => addToCart({ ...item })}
                      className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300"
                      aria-label={`Increase quantity of ${item.name}`}
                    >
                      <Plus className="w-4 h-4 text-gray-600" />
                    </button>
                    <button
                      onClick={() => removeFromCart(item.name, true)} // force remove all
                      className="ml-2 text-red-400 hover:text-red-600"
                      aria-label={`Remove ${item.name} from cart`}
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex justify-between text-xs text-primary font-medium">
                  <button
                    onClick={() => setNoteModalItem(item)}
                    className="flex items-center gap-1"
                  >
                    <StickyNote size={14} />
                    Add Note
                  </button>
                  {Array.isArray(item.addOns) && item.addOns.length > 0 && (
                    <button
                      onClick={() => toggleAddOnExpand(item.name)}
                      className="flex items-center gap-1"
                    >
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      Add-ons
                    </button>
                  )}
                </div>

                {/* Add-ons List */}
                {isExpanded && Array.isArray(item.addOns) && (
                  <div className="pl-3 mt-2 space-y-1">
                    {item.addOns.map((addOn) => (
                      <div
                        key={addOn.name}
                        className="flex justify-between text-sm items-center"
                      >
                        <span className="text-gray-700">{addOn.name}</span>
                        <div className="flex gap-2 items-center">
                          <span className="text-xs text-gray-500">
                            {addOn.price.toFixed(2)} Br
                          </span>
                          <button
                            onClick={() =>
                              updateAddOnQuantity(item.name, addOn.name, -1)
                            }
                            className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300"
                            aria-label={`Decrease quantity of add-on ${addOn.name}`}
                          >
                            <Minus className="w-4 h-4 text-gray-600" />
                          </button>
                          <span>{addOn.quantity || 0}</span>
                          <button
                            onClick={() =>
                              updateAddOnQuantity(item.name, addOn.name, 1)
                            }
                            className="p-1 rounded-full bg-neutral-200 hover:bg-neutral-300"
                            aria-label={`Increase quantity of add-on ${addOn.name}`}
                          >
                            <Plus className="w-4 h-4 text-gray-600" />
                          </button>
                        </div>
                          {/* Optional checkbox toggle if needed */}
                        {/* <input
                          type="checkbox"
                          checked={addOn.quantity > 0}
                          onChange={() =>
                            toggleAddOn(item.name, addOn.name, addOn.price)
                          }
                          className="accent-primary"
                        /> */}
                      </div>
                    ))}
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
            {user && user.selectedTable ? `Table ${user.selectedTable}` : "Assign Table"}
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
