import { create } from "zustand";

export const useCartStore = create((set) => ({
  cart: {},

  addToCart: (item) =>
    set((state) => {
      if (
        !item ||
        typeof item.name !== "string" ||
        typeof item.price !== "number" || // must be number (even if 0)
        isNaN(item.price)
      ) {
        console.warn("Invalid item for cart:", item);
        return state; // no update
      }

      const existingItem = state.cart[item.name];
      const quantity = existingItem ? existingItem.quantity + 1 : 1;

      return {
        cart: {
          ...state.cart,
          [item.name]: { ...item, quantity },
        },
      };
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

  clearCart: () => set({ cart: {} }),

  selectedTable: null,

  // ✅ NEW ACTION: set selected table
  setSelectedTable: (tableId) => set({ selectedTable: tableId }),
 assignTable: (table) => set({ selectedTable: table }),
  // Optional: clear
  clearSelectedTable: () => set({ selectedTable: null }),
}));
