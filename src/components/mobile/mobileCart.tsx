"use client";

import { useEffect, useState, useRef } from "react";
import { useCartStore } from "@/lib/store/cart";
import {
  X,
  ShoppingCart,
  Plus,
  Minus,
  Trash,
  StickyNote,
  ChevronDown,
  AlertCircle,
} from "lucide-react";
import Modal from "../shared/Cart/Modal";
import { useRouter, usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import AddonControl from "../shared/Cart/addOnControl";
import ModifierOptionRadio from "../shared/Cart/modifiersRadio";
import { useSocket } from "@/hooks/use-socket";
import { Button } from "../ui/button";
import toast from "react-hot-toast";

import useCartCalculations from "@/hooks/cart/useCartCalculation";
import useOrderPlacement from "@/hooks/cart/useOrderPlacement";
import { calculateCartItemTotals } from "@/lib/cart-totals";
import type { CartItem, ModifierOption } from "@/types/cart";

export default function MobileCart() {
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [noteTargetItem, setNoteTargetItem] = useState<CartItem | null>(null);
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [showWarning, setShowWarning] = useState<boolean>(false);
  const prevCartItemsCount = useRef<number>(0);
  const hasAutoExpanded = useRef<Record<string, boolean>>({});
  const isOnTablesPage = useRef<boolean>(false);

  const {
    cart,
    addToCart,
    removeFromCart,
    deleteFromCartCompletely,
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
  const restaurantId = session?.user?.restaurantId;
  const { socket, isConnected } = useSocket(restaurantId);
  const cartItems: CartItem[] = Object.values(cart);

  const { total } = useCartCalculations(cartItems);
  const { placeOrder, loading } = useOrderPlacement(
    restaurantId,
    user,
    selectedTable,
    isDelivery,
    socket,
    isConnected
  );

  // Calculate total item count (sum of all quantities)
  const totalItemCount = cartItems.reduce(
    (acc, item) => acc + (item.quantity || 0),
    0
  );

  // Track if we're on the tables page
  useEffect(() => {
    isOnTablesPage.current = pathname === "/waiter/tables";
  }, [pathname]);

  useEffect(() => {
    if (socket) {
      useCartStore.getState().setSocket(socket, restaurantId ?? null);
    }
  }, [socket, restaurantId]);

  useEffect(() => {
    const currentCartItemsCount = cartItems.length;

    // Don't auto-expand when on tables page
    if (isOnTablesPage.current) {
      prevCartItemsCount.current = currentCartItemsCount;
      return;
    }

    if (currentCartItemsCount > prevCartItemsCount.current) {
      const itemsToExpand: Record<string, boolean> = {};
      let shouldExpandCart = false;

      // Find the newly added item(s)
      const currentCart = useCartStore.getState().cart;
      const previousItemCount = prevCartItemsCount.current;

      if (currentCartItemsCount > previousItemCount) {
        const newItemNames = Object.keys(currentCart).filter(
          (itemName) => !hasAutoExpanded.current[itemName]
        );

        for (const itemName of newItemNames) {
          const item = currentCart[itemName];
          const hasModifierGroups =
            item?.modifierGroups && item.modifierGroups.length > 0;

          if (hasModifierGroups) {
            itemsToExpand[itemName] = true;
            hasAutoExpanded.current[itemName] = true;
            shouldExpandCart = true;

            // Auto-select first option for required radio button groups
            item.modifierGroups?.forEach((group) => {
              if (group.required && group.options && group.options.length > 0) {
                if (
                  !group.selectedOptions ||
                  group.selectedOptions.length === 0
                ) {
                  const firstOption = group.options[0];
                  selectModifierOption(itemName, group.name, firstOption.id);
                }
              }
            });
          }
        }

        if (shouldExpandCart && !isExpanded) {
          setIsExpanded(true);
        }

        if (shouldExpandCart) {
          setExpandedItems((prev) => ({ ...prev, ...itemsToExpand }));
          setShowWarning(true);

          const timer = setTimeout(() => setShowWarning(false), 5000);
          return () => clearTimeout(timer);
        }
      }
    }

    prevCartItemsCount.current = currentCartItemsCount;
  }, [cartItems, isExpanded, selectModifierOption, pathname]);

  const toggleExpand = (itemName: string) => {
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

    for (const item of cartItems) {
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
    if (loading || cartItems.length === 0) return;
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
          <span className="text-sm font-semibold">{totalItemCount} items</span>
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
          {noteTargetItem && (
            <Modal
              title={`Note for ${noteTargetItem.name}`}
              initialNote={noteTargetItem.note || ""}
              onClose={() => setNoteTargetItem(null)}
              onSave={(note: string) => {
                updateNote(noteTargetItem.name, note);
                setNoteTargetItem(null);
              }}
            />
          )}

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {cartItems.map((item) => {
              const { addOnsTotal, modifiersTotal, totalPrice } =
                calculateCartItemTotals(item);

              const selectedAddons = (item.AddOns || []).filter(
                (a) => a.quantity > 0
              );
              const selectedModifiers = (item.modifierGroups || []).flatMap(
                (group) =>
                  (group.selectedOptions || []).filter(
                    (opt) => (opt.quantity ?? 0) > 0
                  )
              );

              const hasUnselectedRequiredModifiers = item.modifierGroups?.some(
                (group) =>
                  group.required &&
                  (!group.selectedOptions || group.selectedOptions.length === 0)
              );

              const hasModifierGroups =
                item.modifierGroups && item.modifierGroups.length > 0;
              const hasAddons = item.AddOns && item.AddOns.length > 0;
              const numericPrice = Number(item.price) || 0;

              return (
                <div
                  key={item.name}
                  className={`bg-card rounded-xl p-3 shadow-sm space-y-2 ${
                    hasUnselectedRequiredModifiers
                      ? "border-2 border-amber-400"
                      : "border"
                  }`}
                  role="region"
                  aria-label={`Cart item: ${item.name}`}
                >
                  <div className="flex justify-between items-center">
                    <div className="flex-1">
                      <p className="font-medium text-card-foreground">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {item.quantity} × {numericPrice.toFixed(2)} ETB
                      </p>
                      <p className="font-semibold text-popover-foreground">
                        {totalPrice.toFixed(2)} ETB
                      </p>
                      {item.note && (
                        <p className="text-[11px] text-muted-foreground italic mt-1">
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
                        onClick={() => deleteFromCartCompletely(item.name)}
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
                                {(opt.quantity ?? 1) > 1 && ` x${opt.quantity}`}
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
                    {(hasAddons || hasModifierGroups) && (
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
                      {hasModifierGroups && (
                        <div>
                          <p className="font-semibold text-sm mb-1">
                            Modifiers
                          </p>
                          {item.modifierGroups?.map((group) => (
                            <div key={group.id} className="mb-2">
                              <p className="font-normal text-sm text-muted-foreground">
                                {group.name}
                                {group.required && (
                                  <span className="text-red-500 ml-1">
                                    * REQUIRED
                                  </span>
                                )}
                              </p>
                              {(group.options || []).map((opt: ModifierOption) => {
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
                        </div>
                      )}

                      {hasAddons && (
                        <div className="mt-2">
                          <p className="font-semibold text-sm">Add-ons</p>
                          {item.AddOns?.map((addon) => (
                            <AddonControl
                              key={addon.id}
                              itemName={item.name}
                              addon={addon}
                              onAddonChange={(itemName: string, addonId: number | string, qty: number) =>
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
              <span>Total ({totalItemCount} items)</span>
              <span>{total.toFixed(2)} Br</span>
            </div>
            <Button
              className={`w-full py-3 rounded-xl font-semibold text-sm transition ${
                loading || cartItems.length === 0
                  ? "opacity-60 cursor-not-allowed pointer-events-none"
                  : ""
              } ${
                selectedTable
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : "bg-primary hover:bg-primary/90 text-white"
              }`}
              onClick={handlePlaceOrder}
              disabled={loading || cartItems.length === 0}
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
