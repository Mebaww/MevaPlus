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
import AddonControl from "../shared/Cart/addOnControl";
import ModifierOptionRadio from "../shared/Cart/modifiersRadio";
import { useSocket } from "@/hooks/use-socket";
import { Button } from "../ui/button";

// Import the custom hooks
import useCartCalculations from "@/hooks/cart/useCartCalculation";
import useOrderPlacement from "@/hooks/cart/useOrderPlacement";

export default function MobileCart() {
  const [isExpanded, setIsExpanded] = useState(false);
  const [noteTargetItem, setNoteTargetItem] = useState(null);
  const [expandedItems, setExpandedItems] = useState({});
  const {
    cart,
    addToCart,
    removeFromCart,
    DeleteFromCartCompletely,
    updateNote,
    selectModifierOption,
    updateAddOnQuantity,
    selectedTable,
  } = useCartStore();
  
  const router = useRouter();
  const pathname = usePathname();
  const isDelivery = pathname === "/waiter/delivery";

  const { data: session } = useSession();
  const user = session?.user;
  const tenantId = session?.user.tenantId;
  const { socket, isConnected } = useSocket(tenantId);
  const cartItems = Object.values(cart);


  const { total } = useCartCalculations(cartItems);
  const { placeOrder, loading } = useOrderPlacement(
    tenantId,
    user,
    selectedTable,
    isDelivery,
    socket,
    isConnected
  );

  useEffect(() => {
    if (socket) {
      useCartStore.getState().setSocket(socket, tenantId);
    }
  }, [socket, tenantId]);

  const toggleExpand = (itemName) => {
    setExpandedItems((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };

  const validateRequiredModifiers = () => {
    for (const item of cartItems) {
      for (const group of item.modifierGroups || []) {
        if (group.required && (!group.selectedOptions || group.selectedOptions.length === 0)) {
          toast.error(`Please select a required modifier for "${item.name}".`);
          return false;
        }
      }
    }
    return true;
  };

  const handlePlaceOrder = () => {
    if (!selectedTable && !isDelivery) {
      router.push("/waiter/tables");
      return;
    }
    if (!validateRequiredModifiers()) {
      return;
    }
    placeOrder(cartItems, total);
  };

  if (cartItems.length === 0) return null;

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
            {total.toFixed(2)} Br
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
              <span>{total.toFixed(2)} Br</span>
            </div>
            <Button
              className={`w-full py-3 rounded-xl font-semibold text-sm transition ${
                selectedTable
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : "bg-primary hover:bg-primary/90 text-white"
              }`}
              onClick={handlePlaceOrder}
              disabled={loading}
            >
              {loading
                ? "Placing Order..."
                : isDelivery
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