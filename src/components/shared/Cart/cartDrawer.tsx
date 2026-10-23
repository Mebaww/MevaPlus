"use client";

import { useEffect, useState, useRef } from "react";
import { useCartStore } from "@/lib/store/cart";
import { useRouter } from "next/navigation";
import {
  Minus,
  Plus,
  StickyNote,
  ChevronDown,
  AlertCircle,
  X,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import Modal from "./Modal";
import AddonControl from "./addOnControl";
import ModifierOptionRadio from "./modifiersRadio";
import { useSocket } from "@/hooks/use-socket";
import toast from "react-hot-toast";

import useCartCalculations from "@/hooks/cart/useCartCalculation";
import useOrderPlacement from "@/hooks/cart/useOrderPlacement";
import { useOfflineCartStore } from "@/lib/store/offlineCart";
import { calculateCartItemTotals } from "@/lib/cart-totals";
import type { CartItem, ModifierOption } from "@/types/cart";

const CartDrawer = () => {
  const cart = useCartStore((state) => state.cart);
  const addToCart = useCartStore((state) => state.addToCart);
  const removeFromCart = useCartStore((state) => state.removeFromCart);
  const updateNote = useCartStore((state) => state.updateNote);
  const updateAddOnQuantity = useCartStore(
    (state) => state.updateAddOnQuantity
  );
  const selectModifierOption = useCartStore(
    (state) => state.selectModifierOption
  );
  const selectedTable = useCartStore((state) => state.selectedTable);
  const { data: session } = useSession();
  const user = session?.user;
  const restaurantId = session?.user?.restaurantId;
  const items: CartItem[] = Object.values(cart);
  const pathname = usePathname();
  const isDelivery = pathname === "/waiter/delivery";

  const router = useRouter();
  const { socket, isConnected } = useSocket(restaurantId);
  const [noteModalItem, setNoteModalItem] = useState<CartItem | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [showWarning, setShowWarning] = useState<boolean>(false);
  const initialRender = useRef<boolean>(true);
  const hasManuallyToggled = useRef<Record<string, boolean>>({});

  const { total } = useCartCalculations(items);

  const { placeOrder, loading } = useOrderPlacement(
    restaurantId,
    user,
    selectedTable,
    isDelivery,
    socket,
    isConnected
  );

  useEffect(() => {
    if (socket) {
      useCartStore.getState().setSocket(socket, restaurantId ?? null);
      useOfflineCartStore.getState().setSocket(socket, restaurantId ?? null);
    }
  }, [socket, restaurantId]);

  // Fixed useEffect to only auto-expand NEW items with required modifiers
  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }

    const newExpandedItems = { ...expandedItems };
    let hasNewRequiredItems = false;

    // Check for new items that haven't been manually toggled
    for (const item of items) {
      const hasRequiredModifiers = item.modifierGroups?.some(
        (group) => group.required
      );

      if (
        hasRequiredModifiers &&
        !expandedItems[item.name] &&
        !hasManuallyToggled.current[item.name]
      ) {
        newExpandedItems[item.name] = true;
        hasNewRequiredItems = true;
      }
    }

    if (hasNewRequiredItems) {
      setExpandedItems(newExpandedItems);
      setShowWarning(true);

      const timer = setTimeout(() => setShowWarning(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [expandedItems, items, items.length]);

  const toggleExpand = (itemName: string) => {
    hasManuallyToggled.current[itemName] = true;

    setExpandedItems((prev) => ({
      ...prev,
      [itemName]: !prev[itemName],
    }));
  };

  const validateRequiredModifiers = (): boolean => {
    let isValid = true;
    const itemsWithMissingModifiers: Array<{
      itemName: string;
      groupName: string;
    }> = [];

    for (const item of items) {
      for (const group of item.modifierGroups || []) {
        if (
          group.required &&
          (!group.selectedOptions || group.selectedOptions.length === 0)
        ) {
          itemsWithMissingModifiers.push({
            itemName: item.name,
            groupName: group.name,
          });
          isValid = false;

          setExpandedItems((prev) => ({
            ...prev,
            [item.name]: true,
          }));
        }
      }
    }

    if (itemsWithMissingModifiers.length > 0) {
      if (itemsWithMissingModifiers.length === 1) {
        toast.error(
          `Please select a required modifier for "${itemsWithMissingModifiers[0].itemName}" - ${itemsWithMissingModifiers[0].groupName}.`
        );
      } else {
        toast.error(
          `Please select required modifiers for ${itemsWithMissingModifiers.length} items. Expand each item to see options.`
        );
      }
      setShowWarning(true);
    }

    return isValid;
  };

  const handlePlaceOrder = () => {
    if (loading || items.length === 0) return;
    if (!selectedTable && !isDelivery) {
      router.push("/waiter/tables");
      return;
    }
    if (!validateRequiredModifiers()) {
      return;
    }
    placeOrder(items, total);
  };

  if (items.length === 0) return null;

  return (
    <>
      <aside className="md:w-[220px] md:h-[calc(100vh-1rem)] lg:h-screen lg:w-[280px] max-h-[90vhs] bg-card border-l fixed top-0 right-0 z-50 flex flex-col rounded-l-3xl overflow-hidden transition-all duration-300">
        <div className="px-5 py-4 border-b bg-card flex justify-between items-center">
          <h2 className="text-lg font-semibold text-card-foreground">
            Current Order
          </h2>
        </div>

        {/* Attention-Grabbing Warning Banner */}
        {showWarning && (
          <div className="bg-amber-50 border border-amber-200 px-3 py-2 mx-2 my-2 rounded-lg">
            <div className="flex items-center justify-between text-amber-700">
              <div className="flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <p className="text-xs font-medium">
                  Required options need selection
                </p>
              </div>
              <button
                onClick={() => setShowWarning(false)}
                className="text-amber-600 hover:text-amber-800 hover:bg-amber-100 rounded-full p-0.5 transition-colors"
                aria-label="Dismiss warning"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-2 py-1.5 space-y-3 bg-background">
          {items.map((item, idx) => {
            const { addOnsTotal, modifiersTotal, totalPrice } =
              calculateCartItemTotals(item);

            const hasUnselectedRequiredModifiers = item.modifierGroups?.some(
              (group) =>
                group.required &&
                (!group.selectedOptions || group.selectedOptions.length === 0)
            );

            const isExpanded = expandedItems[item.name];
            const hasOptions =
              (item.AddOns && item.AddOns.length > 0) ||
              (item.modifierGroups && item.modifierGroups.length > 0);

            const numericPrice = Number(item.price) || 0;

            return (
              <div
                key={idx}
                className={`bg-card border p-3 rounded-xl shadow-md space-y-2 relative ${
                  hasUnselectedRequiredModifiers
                    ? "border-2 border-amber-400"
                    : "border"
                }`}
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1">
                    <p className="font-medium text-card-foreground">
                      {item.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.quantity} × {numericPrice.toFixed(2)} Birr
                    </p>
                    {item.note && (
                      <p className="text-[11px] text-card-foreground italic mt-1">
                        📝 {item.note}
                      </p>
                    )}
                    {hasUnselectedRequiredModifiers && (
                      <div className="flex items-center gap-1 mt-1 text-amber-600 text-xs font-semibold bg-amber-50 px-2 py-1 rounded">
                        <AlertCircle size={12} />
                        <span>REQUIRED: Please select options below</span>
                      </div>
                    )}
                  </div>
                  <div className="text-right text-sm font-semibold text-popover-foreground whitespace-nowrap">
                    <p>{totalPrice.toLocaleString("en-US")} ETB</p>
                    {(addOnsTotal > 0 || modifiersTotal > 0) && (
                      <p className="text-xs text-secondary font-medium">
                        + {(addOnsTotal + modifiersTotal).toFixed(2)} ETB
                      </p>
                    )}
                  </div>
                </div>

                {/* Options section */}
                {hasOptions && (
                  <>
                    <div className="flex justify-between items-center mt-2">
                      <button
                        onClick={() => setNoteModalItem(item)}
                        className="text-xs text-primary dark:text-secondary flex items-center gap-1 hover:underline"
                      >
                        <StickyNote size={14} />
                        Add Note
                      </button>
                      <button
                        onClick={() => toggleExpand(item.name)}
                        className="text-xs text-card-foreground flex items-center gap-1 hover:underline"
                      >
                        <ChevronDown
                          size={14}
                          className={`transition-transform ${isExpanded ? "rotate-180" : ""}`}
                        />
                        {isExpanded ? "Hide Options" : "Show Options"}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 space-y-2 border-t pt-2">
                        {item.modifierGroups?.map((group, gi) => (
                          <div key={gi} className="mb-2 mt-1">
                            <p className="font-semibold text-sm text-muted-foreground">
                              {group.name}{" "}
                              {group.required && (
                                <span className="text-red-500">* REQUIRED</span>
                              )}
                            </p>
                            {(group.options || []).map((opt: ModifierOption, oi: number) => {
                              const isSelected = (
                                group.selectedOptions || []
                              ).some((sel) => sel.id === opt.id);
                              return (
                                <ModifierOptionRadio
                                  key={oi}
                                  itemName={item.name}
                                  groupName={group.name}
                                  option={opt}
                                  isSelected={isSelected}
                                  required={group.required}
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
                        {item.AddOns && item.AddOns.length > 0 && (
                          <div>
                            <p className="font-semibold text-sm">Add-ons</p>
                            {item.AddOns.map((addon, i) => (
                              <AddonControl
                                key={i}
                                itemName={item.name}
                                addon={addon}
                                onAddonChange={(
                                  itemName: string,
                                  addonId: number | string,
                                  quantity: number
                                ) =>
                                  updateAddOnQuantity(
                                    itemName,
                                    addonId,
                                    quantity
                                  )
                                }
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* Quantity controls - always visible */}
                <div className="flex justify-between items-center">
                  <div className="flex gap-2">
                    <button
                      onClick={() => removeFromCart(item.name)}
                      className="px-2 py-1 border cursor-pointer rounded-full bg-card hover:bg-accent"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="text-sm text-muted-foreground font-medium">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => addToCart(item)}
                      className="px-2 py-1 border cursor-pointer rounded-full bg-card hover:bg-accent"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  {/* If no options, show only Add Note button */}
                  {!hasOptions && (
                    <button
                      onClick={() => setNoteModalItem(item)}
                      className="text-xs text-primary dark:text-secondary flex items-center gap-1 hover:underline"
                    >
                      <StickyNote size={14} />
                      Add Note
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="px-5 py-4 border-t bg-card">
          <div className="flex justify-between text-sm font-semibold text-foreground mb-3">
            <span>Total</span>
            <span>
              {total.toLocaleString("en-us", { minimumFractionDigits: 2 })} Birr
            </span>
          </div>
          <button
            onClick={handlePlaceOrder}
            disabled={loading || items.length === 0}
            className={`w-full py-2.5 rounded-xl font-semibold text-sm transition ${
              loading || items.length === 0
                ? "opacity-60 cursor-not-allowed pointer-events-none"
                : ""
            } ${
              selectedTable
                ? "bg-green-600 hover:bg-green-700 text-white"
                : "bg-primary hover:bg-primary/90 text-white"
            }`}
          >
            {loading
              ? "Placing Order..."
              : isDelivery
                ? "Place Order"
                : selectedTable
                  ? `Submit Order for Table: ${selectedTable.name}`
                  : "Assign Table"}
          </button>
        </div>
      </aside>
      {noteModalItem && (
        <Modal
          title={`Note for ${noteModalItem.name}`}
          onClose={() => setNoteModalItem(null)}
          onSave={(note: string) => {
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
