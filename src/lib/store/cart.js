import { create } from "zustand";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";
import { getServerSession } from "next-auth";
export const useCartStore = create((set, get) => ({
  cart: {},
  selectedTable: null,

  // Offline orders queue
  ordersQueue: [],

  //socket logic
  socket: null,
  isConnected: false,
  businessId: null,

  setSocket: (socket, businessId) =>
    set({ socket, isConnected: !!socket, businessId }),
  // --- Cart actions ---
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

  DeleteFromCartCompletely: (itemName) =>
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

  setSelectedTable: (table) => set({ selectedTable: table }),
  assignTable: (table) => set({ selectedTable: table }),
  clearSelectedTable: () => set({ selectedTable: null }),

  addonEditOnlyItemName: null,
  setAddonEditOnlyItem: (name) => set({ addonEditOnlyItemName: name }),
  clearAddonEditOnlyItem: () => set({ addonEditOnlyItemName: null }),

  // --- Offline order support ---

  addOfflineOrder: (order, role) => {
    // Only cashier, owner, and manager can add offline orders
    if (role !== "cashier" && role !== "owner" && role !== "manager") {
      console.warn("Only cashiers can create offline orders");
      return; // exit without adding
    }

    // Add order to offline queue
    set((state) => ({
      ordersQueue: [
        ...state.ordersQueue,
        { ...order, pendingSync: true, offlineId: uuidv4() }, // offlineId for tracking
      ],
      cart: {},
      selectedTable: null
    }));
  },

  cancelOfflineOrder: (offlineId) =>
    set((state) => ({
      ordersQueue: state.ordersQueue.filter((o) => o.offlineId !== offlineId),
    })),

  completeOrder: async (order) => {
    if (order.pendingSync) {
      // mark offline order as completed
      set((state) => ({
        ordersQueue: state.ordersQueue.map((o) =>
          o.offlineId === order.offlineId ? { ...o, status: "completed" } : o
        ),
      }));
    } else {
      // send to server if already synced
      try {
        await axios.post(`/api/order/complete/${order.id}`);
        
      } catch (err) {
        console.warn("Failed to complete server order:", err);
      }
    }
  },

  syncOrders: async () => {
    const state = get();
    const successfullySynced = [];

    for (let offlineOrder of state.ordersQueue) {
      if (offlineOrder.syncing) continue; // skip if already syncing

      set((s) => ({
        ordersQueue: s.ordersQueue.map((o) =>
          o.offlineId === offlineOrder.offlineId ? { ...o, syncing: true } : o
        ),
      }));

      try {
        const res = await axios.post("/api/order/create", offlineOrder);
        const realOrder = res.data.order;
        successfullySynced.push(offlineOrder);
        if (state.socket && state.isConnected) {
          state.socket.emit("order-placed", {
            order: realOrder,
            room: state.businessId,
      });
          console.log("offline order cart", offlineOrder)
        }
      } catch (err) {
        console.warn("Failed to sync order:", err);
        // increment retry attempts
        set((s) => ({
          ordersQueue: s.ordersQueue.map((o) =>
            o.offlineId === offlineOrder.offlineId
              ? {
                  ...o,
                  syncAttempts: (o.syncAttempts || 0) + 1,
                  syncing: false,
                }
              : o
          ),
        }));
      }
    }

    // Remove successfully synced orders
    set((s) => ({
      ordersQueue: s.ordersQueue.filter(
        (o) =>
          !successfullySynced.some((synced) => synced.offlineId === o.offlineId)
      ),
    }));
  },

  // --- Selectors ---
  getTableOrders: () => {
    const { ordersQueue } = get();
    const serverOrders = getServerOrders(); // define or pass in server orders separately
    const combined = [
      ...serverOrders,
      ...ordersQueue.map((o) => ({ ...o, pendingSync: true })),
    ];

    return combined.reduce((acc, order) => {
      if (!acc[order.tableId]) acc[order.tableId] = [];
      acc[order.tableId].push(order);
      return acc;
    }, {});
  },
}));
