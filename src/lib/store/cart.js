import { create } from "zustand";

export const useCartStore = create((set) => ({

  cart: {},
  selectedTable: null, // This is the single, definitive declaration of selectedTable's initial state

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
      } else {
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
      }
    }),

  selectModifierOption: (itemName, groupName, optionId) =>
    set((state) => {
      console.log("--- selectModifierOption Called ---");
      console.log("Attempting to select:", { itemName, groupName, optionId });

      const cartEntry = state.cart[itemName];
      if (!cartEntry) {
        console.warn(`Cart entry for item "${itemName}" NOT FOUND. State not updated.`);
        return state;
      }
      console.log("Found cart entry:", cartEntry);

      const updatedModifierGroups = (cartEntry.modifierGroups ?? []).map((group) => {
        if (group.name === groupName) {
          console.log(`Matching modifier group found: ${group.name}. Type: ${group.type}`);

          const optionToSelect = group.options.find(opt => opt.id === optionId);

          if (!optionToSelect) {
            console.warn(`Modifier option with ID "${optionId}" NOT FOUND within group "${groupName}" options. Available options for this group:`, group.options);
            return group;
          }
          console.log("Option to select found:", optionToSelect);

          if (group.type === "single") {
            console.log("Handling single-select modifier.");
            return {
              ...group,
              selectedOptions: [{ ...optionToSelect, quantity: 1 }],
            };
          } else if (group.type === "multiple") {
            console.log("Handling multiple-select modifier.");
            const isAlreadySelected = (group.selectedOptions || []).some(
              (opt) => opt.id === optionId
            );

            let newSelectedOptions;
            if (isAlreadySelected) {
              newSelectedOptions = (group.selectedOptions || []).filter(
                (opt) => opt.id !== optionId
              );
              console.log("Option already selected, removing. New selected options:", newSelectedOptions);
            } else {
              newSelectedOptions = [...(group.selectedOptions || []), { ...optionToSelect, quantity: 1 }];
              console.log("Option not selected, adding. New selected options:", newSelectedOptions);
            }
            return { ...group, selectedOptions: newSelectedOptions };
          }
          console.warn(`Modifier group type "${group.type}" is not recognized ('single' or 'multiple'). No selection logic applied.`);
          return group;
        }
        return group;
      });

      console.log("Updated modifier groups for item:", updatedModifierGroups);
      console.log("--- selectModifierOption END ---");

      return {
        cart: {
          ...state.cart,
          [itemName]: {
            ...cartEntry,
            modifierGroups: updatedModifierGroups,
          },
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

    DeleteFromCartCompletely: (itemName) =>
    set((state) => {
      const updatedCart = { ...state.cart };
      delete updatedCart[itemName];
      return { cart: updatedCart };
    }),
    

  updateAddOnQuantity: (itemName, addonId, quantity) =>
    set((state) => {
      const cartEntry = state.cart[itemName];
      if (!cartEntry) {
        console.warn(`Cart entry for item "${itemName}" not found when updating add-on.`);
        return state;
      }

      const updatedDirectAddOns = (cartEntry.directAddOns || []).map((addon) => {
        if (addon.id === addonId) {
          return { ...addon, quantity };
        }
        return addon;
      });

      return {
        cart: {
          ...state.cart,
          [itemName]: {
            ...cartEntry,
            directAddOns: updatedDirectAddOns,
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

  // FIX FOR BUG 1: Clear cart AND selectedTable
  clearCart: () => set({ cart: {}, selectedTable: null }),


  setSelectedTable: (table) => set({ selectedTable: table }),

  assignTable: (table) => set({ selectedTable: table }), 
  clearSelectedTable: () => set({ selectedTable: null }), // Can be removed if clearCart is the primary way to clear both.

  addonEditOnlyItemName: null,
  setAddonEditOnlyItem: (name) => set({ addonEditOnlyItemName: name }),
  clearAddonEditOnlyItem: () => set({ addonEditOnlyItemName: null }),
}));