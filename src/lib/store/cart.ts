import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createIDBStorage } from "./idb";
import type {
  CartStore,
  CartItem,
  CartTable,
  SocketLike,
  ModifierGroup,
  ModifierOption,
  AddOnItem,
} from "@/types/cart";

type CartPersistedState = {
  selectedTable: CartTable | null;
  cart: Record<string, CartItem>;
};

export const useCartStore = create<CartStore>()(
  persist(
    (set) => ({
      // ========== STATE ==========
      cart: {},
      selectedTable: null,

      // Socket for real-time updates (online only)
      socket: null,
      isConnected: false,
      restaurantId: null,

      addonEditOnlyItemName: null,

      // ========== SOCKET ACTIONS ==========
      setSocket: (socket: SocketLike, restaurantId: number | null) =>
        set({ socket, isConnected: Boolean(socket), restaurantId }),

      // ========== CART ACTIONS ==========
      addToCart: (item: CartItem) =>
        set((state) => {
          if (
            !item ||
            typeof item.name !== "string" ||
            (typeof item.price !== "number" && typeof item.price !== "string") ||
            (typeof item.price === "number" && isNaN(item.price))
          ) {
            console.warn("Invalid item for cart:", item);
            return state;
          }

          const existingItem = state.cart[item.name];

          if (existingItem) {
            return {
              cart: {
                ...state.cart,
                [item.name]: {
                  ...existingItem,
                  quantity: existingItem.quantity + 1,
                },
              },
            };
          }

          const initializedAddons: AddOnItem[] = (item.AddOns || []).map((a) => ({
            ...a,
            quantity: 0,
          }));

          const initializedModifierGroups: ModifierGroup[] = (
            item.modifierGroups || []
          ).map((group) => {
            let initialSelectedOptions: ModifierOption[] = [];
            const groupType = group.type || "single";
            if (groupType === "single" && group.options && group.options.length > 0) {
              initialSelectedOptions = [{ ...group.options[0], quantity: 1 }];
            }
            return {
              ...group,
              type: groupType,
              selectedOptions: initialSelectedOptions,
            };
          });

          return {
            cart: {
              ...state.cart,
              [item.name]: {
                ...item,
                quantity: 1,
                AddOns: initializedAddons,
                modifierGroups: initializedModifierGroups,
              },
            },
          };
        }),

      selectModifierOption: (
        itemName: string,
        groupName: string,
        optionId: number | string
      ) =>
        set((state) => {
          const cartEntry = state.cart[itemName];
          if (!cartEntry) return state;

          const updatedModifierGroups = (cartEntry.modifierGroups ?? []).map(
            (group) => {
              if (group.name !== groupName) return group;

              const optionToSelect = group.options.find(
                (opt) => opt.id === optionId
              );
              if (!optionToSelect) return group;

              if (group.type === "single" || !group.type) {
                return {
                  ...group,
                  selectedOptions: [{ ...optionToSelect, quantity: 1 }],
                };
              }

              if (group.type === "multiple") {
                const isSelected = (group.selectedOptions || []).some(
                  (opt) => opt.id === optionId
                );
                const newSelected = isSelected
                  ? (group.selectedOptions || []).filter(
                      (opt) => opt.id !== optionId
                    )
                  : [
                      ...(group.selectedOptions || []),
                      { ...optionToSelect, quantity: 1 },
                    ];
                return { ...group, selectedOptions: newSelected };
              }

              return group;
            }
          );

          return {
            cart: {
              ...state.cart,
              [itemName]: { ...cartEntry, modifierGroups: updatedModifierGroups },
            },
          };
        }),

      removeFromCart: (itemName: string) =>
        set((state) => {
          const updated = { ...state.cart };
          const existing = updated[itemName];
          if (!existing) return state;

          if (existing.quantity <= 1) {
            delete updated[itemName];
          } else {
            updated[itemName] = {
              ...existing,
              quantity: existing.quantity - 1,
            };
          }

          return { cart: updated };
        }),

      deleteFromCartCompletely: (itemName: string) =>
        set((state) => {
          const updatedCart = { ...state.cart };
          delete updatedCart[itemName];
          return { cart: updatedCart };
        }),

      updateAddOnQuantity: (
        itemName: string,
        addonId: number | string,
        quantity: number
      ) =>
        set((state) => {
          const cartEntry = state.cart[itemName];
          if (!cartEntry) return state;

          const updatedAddOns = (cartEntry.AddOns || []).map((addon) =>
            addon.id === addonId ? { ...addon, quantity } : addon
          );

          return {
            cart: {
              ...state.cart,
              [itemName]: { ...cartEntry, AddOns: updatedAddOns },
            },
          };
        }),

      updateNote: (itemName: string, note: string) =>
        set((state) => {
          const item = state.cart[itemName];
          if (!item) return state;
          return { cart: { ...state.cart, [itemName]: { ...item, note } } };
        }),

      clearCart: () => set({ cart: {}, selectedTable: null }),

      // ========== TABLE MANAGEMENT ==========
      setSelectedTable: (table: CartTable | null) =>
        set({ selectedTable: table }),
      assignTable: (table: CartTable | null) =>
        set({ selectedTable: table }),
      clearSelectedTable: () => set({ selectedTable: null }),

      // ========== ADDON EDIT MANAGEMENT ==========
      setAddonEditOnlyItem: (name: string | null) =>
        set({ addonEditOnlyItemName: name }),
      clearAddonEditOnlyItem: () => set({ addonEditOnlyItemName: null }),
    }),
    {
      name: "cart-storage",
      storage: createIDBStorage<CartPersistedState>(),
      partialize: (state): CartPersistedState => ({
        selectedTable: state.selectedTable,
        cart: state.cart,
      }),
    }
  )
);
