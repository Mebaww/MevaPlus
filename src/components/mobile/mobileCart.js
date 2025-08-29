"use client";

import { useEffect, useState } from "react";
import { useCartStore } from "@/lib/store/cart";
import {
  X,
  ShoppingCart,
  Plus,
  Minus,
  Trash,
  StickyNote,
  ChevronDown,
} from "lucide-react";

import Modal from "../shared/Cart/Modal";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import axios from "axios";
import AddonControl from "../shared/Cart/addOnControl";
import ModifierOptionRadio from "../shared/Cart/modifiersRadio";
import toast from "react-hot-toast";
import { useSocket } from "@/hooks/use-socket";
import { Button } from "../ui/button";

export default function MobileCart() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [noteTargetItem, setNoteTargetItem] = useState(null);
  const [expandedItems, setExpandedItems] = useState({});
  const [loading, setLoading] = useState();
  const {
    cart,
    addToCart,
    removeFromCart,
    DeleteFromCartCompletely,
    updateNote,
    updateAddOnQuantity,
    selectModifierOption,
    clearCart,
    clearSelectedTable,
    selectedTable,
  } = useCartStore();
  const router = useRouter();
  const pathname = usePathname();
  const isDelivery = pathname === "/waiter/delivery";

  const { data: session } = useSession();
  const user = session?.user;
  const businessId = session?.user.businessId;
  const { socket, isConnected } = useSocket(businessId);
  const cartItems = Object.values(cart);


  useEffect(() => {
    if (socket) {
      useCartStore.getState().setSocket(socket, businessId);
    }
  }, [socket, businessId]);

  const totalAmount = cartItems.reduce((sum, item) => {
    const basePrice = item.price * item.quantity;
    const addOnsTotal = (item.directAddOns || []).reduce(
      (addonSum, a) => addonSum + a.price * (a.quantity || 0),
      0
    );
    const modifiersTotal = (item.modifierGroups || []).reduce(
      (groupSum, group) =>
        groupSum +
        (group.selectedOptions || []).reduce(
          (optSum, opt) => optSum + opt.price * (opt.quantity || 0),
          0
        ),
      0
    );
    return sum + basePrice + addOnsTotal + modifiersTotal;
  }, 0);

  const toggleExpand = (itemName) => {
    setExpandedItems((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };

  if (cartItems.length === 0) return null;

  const handlePlaceOrder = async () => {
    if (!selectedTable && !isDelivery) {
      router.push("/waiter/tables");
      return;
    }

    if (!user) {
      toast.error("Please log in to place an order.");
      router.push("/login");
      return;
    }

    if (cartItems.length === 0) {
      toast.error("Cart is empty.");
      return;
    }

    const orderItems = cartItems.map(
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
      businessId: user.businessId,
      guests: 1,
      userId: user.id,
      total: totalAmount,
      items: orderItems,
    };

    try {
      setLoading(true);

      if (navigator.onLine) {
        // Online: send order immediately
        const { data } = await axios.post("/api/order/create", orderPayload);

        if (data.success) {
          toast.success("Order placed successfully!");
          if (isConnected) {
            socket.emit("order-placed", {
              order: data.order,
              room: businessId,
            });
          }

          clearCart();
          router.push("/waiter");
        } else {
          toast.error(data.error || "Failed to place order.");
        }
      } else {
        // Offline: add to local queue
        if (
          user.role == "cashier" ||
          user.role == "owner" ||
          user.role == "manager"
        ) {
          useCartStore.getState().addOfflineOrder(orderPayload, user?.role);
          toast.success("You are offline. Order queued and will sync later.");
          clearCart();
          router.push("/waiter");
        } else {
          toast.error(
            "Only cashiers, owners, and managers can place offline orders."
          );
        }
      }
    } catch (error) {
      toast.error("An error occurred while placing the order.");
      console.error("Axios error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!isExpanded && (
        <Button
          onClick={() => setIsExpanded(true)}
          className="fixed bottom-20 right-4 z-[1500] bg-primary text-white px-5 py-3 rounded-full shadow-xl flex items-center gap-2"
          aria-label="Open cart"
        >
          <ShoppingCart className="w-5 h-5" />
          <span className="text-sm font-semibold">
            {totalAmount.toFixed(2)} Br
          </span>
        </Button>
      )}

      {isExpanded && (
        <div className="fixed inset-0 bg-background z-[9999] flex flex-col rounded-t-3xl shadow-2xl">
          <div className="flex justify-between items-center px-4 py-3 border-b shadow-sm">
            <h2 className="text-lg font-bold text-foreground">Current Order</h2>
            <Button
              variant={"outline"}
              onClick={() => setIsExpanded(false)}
              aria-label="Close cart"
            >
              <X className="w-6 h-6 text-popover-foreground" />
            </Button>
          </div>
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

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {cartItems.map((item) => {
              const basePriceTotal = item.price * item.quantity;
              const selectedAddons = (item.directAddOns || []).filter(
                (a) => a.quantity > 0
              );
              const selectedModifiers = (item.modifierGroups || []).flatMap(
                (group) =>
                  (group.selectedOptions || []).filter(
                    (opt) => opt.quantity > 0
                  )
              );
              const addOnsTotal = selectedAddons.reduce(
                (acc, addon) => acc + addon.price * addon.quantity,
                0
              );
              const modifiersTotal = selectedModifiers.reduce(
                (acc, opt) => acc + opt.price * opt.quantity,
                0
              );
              const totalPrice = basePriceTotal + addOnsTotal + modifiersTotal;

              return (
                <div
                  key={item.name}
                  className="bg-card rounded-xl p-3 shadow-sm space-y-2"
                  role="region"
                  aria-label={`Cart item: ${item.name}`}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-medium text-card-foreground">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.quantity} × {item.price.toFixed(2)} Br
                      </p>
                      <p className="font-semibold text-popover-foreground">
                        {totalPrice.toFixed(2)} Br
                      </p>

                      {item.note && (
                        <p className="text-[11px] text-muted-foreground italic mt-1">
                          📝 {item.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant={"outline"}
                        onClick={() => removeFromCart(item.name)}
                        className="p-1 rounded-full"
                        aria-label={`Decrease quantity of ${item.name}`}
                      >
                        <Minus className="w-4 h-4" />
                      </Button>
                      <span className="text-sm font-semibold">
                        {item.quantity}
                      </span>
                      <Button
                        variant={"outline"}
                        onClick={() => addToCart(item)}
                        className="p-1 text-card-foreground rounded-full"
                        aria-label={`Increase quantity of ${item.name}`}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                      <Button
                        variant={"destructive"}
                        onClick={() => DeleteFromCartCompletely(item.name)}
                        className="ml-2"
                        aria-label={`Remove all ${item.name}`}
                      >
                        <Trash className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {(selectedAddons.length > 0 ||
                    selectedModifiers.length > 0) && (
                    <div className="mt-2 pt-2 border-t">
                      {selectedModifiers.length > 0 && (
                        <div className="text-xs text-card-foreground">
                          <p className="font-semibold text-sm mb-1">
                            Modifiers: {modifiersTotal.toFixed(2)} Br
                          </p>
                          <ul className="list-disc ml-5 space-y-1">
                            {selectedModifiers.map((opt, i) => (
                              <li key={i}>
                                <span className="text-secondary font-medium">
                                  {opt.name}
                                </span>
                                {opt.quantity > 1 && ` x${opt.quantity}`}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {selectedAddons.length > 0 && (
                        <div className="text-xs text-card-foreground mt-2">
                          <p className="font-semibold text-sm mb-1">
                            Add-ons: {addOnsTotal.toFixed(2)} Br
                          </p>
                          <ul className="list-disc ml-5 space-y-1">
                            {selectedAddons.map((addon, i) => (
                              <li key={i}>
                                <span className="text-secondary font-medium">
                                  {addon.name}
                                </span>
                                {addon.quantity > 1 && ` x${addon.quantity}`}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex justify-between text-xs font-medium">
                    <Button
                      variant={"outline"}
                      onClick={() => setNoteTargetItem(item)}
                      className="flex items-center gap-1"
                    >
                      <StickyNote size={14} />
                      Add Note
                    </Button>
                    {(item.directAddOns?.length > 0 ||
                      item.modifierGroups?.length > 0) && (
                      <Button
                        variant={"outline"}
                        onClick={() => toggleExpand(item.name)}
                        className="flex items-center gap-1"
                      >
                        <ChevronDown
                          size={14}
                          className={
                            expandedItems[item.name] ? "rotate-180" : ""
                          }
                        />
                        Options
                      </Button>
                    )}
                  </div>

                  {expandedItems[item.name] && (
                    <div className="mt-2 space-y-2 border-t pt-2">
                      {item.modifierGroups?.length > 0 && (
                        <div>
                          <p className="font-semibold text-sm mb-1">
                            Modifiers
                          </p>
                          {item.modifierGroups.map((group) => (
                            <div key={group.id} className="mb-2">
                              <p className="font-normal text-sm text-muted-foreground">
                                {group.name}
                              </p>
                              {(group.options || []).map((opt) => {
                                const isSelected = (
                                  group.selectedOptions || []
                                ).some((sel) => sel.id === opt.id);
                                return (
                                  <ModifierOptionRadio
                                    key={opt.id}
                                    itemName={item.name}
                                    groupName={group.name}
                                    option={opt}
                                    isSelected={isSelected}
                                    onSelect={() =>
                                      selectModifierOption(
                                        item.name,
                                        group.name,
                                        opt.id
                                      )
                                    }
                                  />
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      )}

                      {item.directAddOns?.length > 0 && (
                        <div className="mt-2">
                          <p className="font-semibold text-sm">Add-ons</p>
                          {item.directAddOns.map((addon) => (
                            <AddonControl
                              key={addon.id}
                              itemName={item.name}
                              addon={addon}
                              onAddonChange={(itemName, addonId, qty) =>
                                updateAddOnQuantity(itemName, addonId, qty)
                              }
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t px-4 py-4 bg-card shadow-inner">
            <div className="flex justify-between text-sm font-semibold mb-3">
              <span>Total</span>
              <span>{totalAmount.toFixed(2)} Br</span>
            </div>
            <Button
              className={`w-full py-3 rounded-xl font-semibold text-sm transition ${
                selectedTable
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : "bg-primary hover:bg-primary/90 text-white"
              }`}
              onClick={handlePlaceOrder}
              disabled={false}
            >
              {isDelivery
                ? "Place Order"
                : selectedTable
                  ? `Submit Order for Table: ${selectedTable.name}`
                  : "Assign Table"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
