import { create } from "zustand";

export const useCartStore = create((set) => ({
  cart: {},

  addToCart: (item) =>
    set((state) => {
      if (
        !item ||
        typeof item.name !== "string" ||
        typeof item.price !== "number" ||
        isNaN(item.price) ||
        typeof item.dishId !== "number"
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
      } else {
        const initializedAddOns = (item.addOns || []).map((a) => ({
          ...a,
          quantity: 0,
        }));

        return {
          cart: {
            ...state.cart,
            [item.name]: {
              ...item,
              quantity: 1,
              addOns: initializedAddOns,
            },
          },
        };
      }
    }),

  removeFromCart: (name) =>
    set((state) => {
      const updated = { ...state.cart };
      const existing = updated[name];
      if (!existing) return state;

      if (existing.quantity <= 1) {
        delete updated[name];
      } else {
        updated[name].quantity -= 1;
      }

      return { cart: updated };
    }),

  updateAddOnQuantity: (itemName, addonName, quantity) =>
    set((state) => {
      const item = state.cart[itemName];
      if (!item) return state;

      const updatedAddOns = (item.addOns || []).map((a) =>
        a.name === addonName ? { ...a, quantity } : a
      );

      return {
        cart: {
          ...state.cart,
          [itemName]: {
            ...item,
            addOns: updatedAddOns,
          },
        },
      };
    }),

  updateNote: (itemName, note) =>
    set((state) => {
      const item = state.cart[itemName];
      if (!item) return state;

      return {
        cart: {
          ...state.cart,
          [itemName]: {
            ...item,
            note,
          },
        },
      };
    }),

  clearCart: () => set({ cart: {} }),

  selectedTable: null,
  setSelectedTable: (table) => set({ selectedTable: table }),
  assignTable: (table) => set({ selectedTable: table }),
  clearSelectedTable: () => set({ selectedTable: null }),
  addonEditOnlyItemName: null,
  setAddonEditOnlyItem: (name) => set({ addonEditOnlyItemName: name }),
  clearAddonEditOnlyItem: () => set({ addonEditOnlyItemName: null }),
}));
