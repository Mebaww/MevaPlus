import {create} from "zustand";

export const useCartStore = create((set) => ({
  cart: {},
  addToCart: (item) =>
    set((state) => {
      const existingItem = state.cart[item.name];
      const quantity = existingItem ? existingItem.quantity + 1 : 1;
      return {
        cart: {
          ...state.cart,
          [item.name]: { ...item, quantity },
        },
      };
    }),
    removeFromCart: (name) => set((state) => {
        const updated = {...state.cart}
        if(updated[name].quantity <= 1) delete updated[name];
        else    updated[name].quantity -= 1;
        return { cart: updated };

    }),
    clearCart: () => set({ cart: {} }),
}));



