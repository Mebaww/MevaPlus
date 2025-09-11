import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createIDBStorage } from "./idb";

export const useCartStore = create(
  persist(
    (set, get) => ({
      // ========== STATE ==========
      cart: {},
      selectedTable: null,
      
      // Socket for real-time updates (online only)
      socket: null,
      isConnected: false,
      restaurantId: null,

      // ========== SOCKET ACTIONS ==========
      setSocket: (socket, restaurantId) =>
        set({ socket, isConnected: !!socket, restaurantId }),

      // ========== CART ACTIONS ==========
      addToCart: (item) =>
        set((state) => {
          if (
            !item ||
            typeof item.name !== "string" ||
            typeof item.price !== "number" ||
            isNaN(item.price)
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

          const initializedDirectAddOns = (item.directAddOns || []).map((a) => ({
            ...a,
            quantity: 0,
          }));
          
          const initializedModifierGroups = (item.modifierGroups || []).map(
            (group) => {
              let initialSelectedOptions = [];
              const groupType = "single";
              if (group.options && group.options.length > 0) {
                initialSelectedOptions = [{ ...group.options[0], quantity: 1 }];
              }
              return {
                ...group,
                type: groupType,
                selectedOptions: initialSelectedOptions,
              };
            }
          );

          return {
            cart: {
              ...state.cart,
              [item.name]: {
                ...item,
                quantity: 1,
                directAddOns: initializedDirectAddOns,
                modifierGroups: initializedModifierGroups,
              },
            },
          };
        }),

      selectModifierOption: (itemName, groupName, optionId) =>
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

              if (group.type === "single") {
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

      removeFromCart: (itemName) =>
        set((state) => {
          const updated = { ...state.cart };
          const existing = updated[itemName];
          if (!existing) return state;

          if (existing.quantity <= 1) {
            delete updated[itemName];
          } else {
            updated[itemName].quantity -= 1;
          }

          return { cart: updated };
        }),

      deleteFromCartCompletely: (itemName) =>
        set((state) => {
          const updatedCart = { ...state.cart };
          delete updatedCart[itemName];
          return { cart: updatedCart };
        }),

      updateAddOnQuantity: (itemName, addonId, quantity) =>
        set((state) => {
          const cartEntry = state.cart[itemName];
          if (!cartEntry) return state;

          const updatedDirectAddOns = (cartEntry.directAddOns || []).map((addon) =>
            addon.id === addonId ? { ...addon, quantity } : addon
          );

          return {
            cart: {
              ...state.cart,
              [itemName]: { ...cartEntry, directAddOns: updatedDirectAddOns },
            },
          };
        }),

      updateNote: (itemName, note) =>
        set((state) => {
          const item = state.cart[itemName];
          if (!item) return state;
          return { cart: { ...state.cart, [itemName]: { ...item, note } } };
        }),

      clearCart: () => set({ cart: {}, selectedTable: null }),

      // ========== TABLE MANAGEMENT ==========
      setSelectedTable: (table) => set({ selectedTable: table }),
      assignTable: (table) => set({ selectedTable: table }),
      clearSelectedTable: () => set({ selectedTable: null }),

      // ========== ADDON EDIT MANAGEMENT ==========
      addonEditOnlyItemName: null,
      setAddonEditOnlyItem: (name) => set({ addonEditOnlyItemName: name }),
      clearAddonEditOnlyItem: () => set({ addonEditOnlyItemName: null }),

    }),
    {
      name: "cart-storage",
      storage: createIDBStorage(),
      partialize: (state) => ({
        selectedTable: state.selectedTable,
        cart: state.cart,
      }),
    }
  )
);