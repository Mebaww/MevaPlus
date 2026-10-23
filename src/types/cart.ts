export type AddOnItem = {
  id: number | string;
  name: string;
  price: number | string;
  quantity: number;
};

export type ModifierOption = {
  id: number | string;
  name: string;
  price: number | string;
  quantity?: number;
};

export type ModifierGroupType = "single" | "multiple";

export type ModifierGroup = {
  id: number | string;
  name: string;
  type?: ModifierGroupType;
  required?: boolean;
  minSelect?: number;
  maxSelect?: number;
  options: ModifierOption[];
  selectedOptions?: ModifierOption[];
};

export type CartItem = {
  id?: number | string;
  dishId?: number | string;
  name: string;
  price: number | string;
  quantity: number;
  image?: string | null;
  note?: string;
  categoryName?: string;
  AddOns?: AddOnItem[];
  modifierGroups?: ModifierGroup[];
};

export type CartTable = {
  id: number;
  name?: string;
  number?: number | string;
  sectionId?: number | null;
  sectionName?: string;
  status?: string;
};

export type OrderPlacementAddOn = {
  addOnId: number | string;
  name: string;
  quantity: number;
  price: number | string;
};

export type OrderPlacementModifierOption = {
  modifierOptionId: number | string;
  name: string;
  quantity: number;
  price: number | string;
};

export type OrderPlacementModifierGroup = {
  groupId: number | string;
  groupName: string;
  options: OrderPlacementModifierOption[];
};

export type OrderPlacementItem = {
  dishId: number | string;
  name: string;
  quantity: number;
  basePrice: number;
  addOnsTotal: number;
  modifiersTotal: number;
  totalPrice: number;
  note?: string;
  addOns: OrderPlacementAddOn[];
  modifiers: OrderPlacementModifierGroup[];
};

export type OrderType = "dine_in" | "delivery";

export type OrderPlacementPayload = {
  type: OrderType;
  tableId?: number | null;
  restaurantId?: number | null;
  guests?: number;
  userId?: string;
  total: number;
  items: OrderPlacementItem[];
  offlineId?: string;
};

export type OfflineOrderActionType = "create" | "status-update";

export type OfflineOrder = OrderPlacementPayload & {
  offlineId: string;
  pendingSync: boolean;
  createdAt: string;
  status: string;
  syncAttempts: number;
  lastError: string | null;
  syncing: boolean;
  actionType: OfflineOrderActionType;
  id?: number | string;
};

export type SyncStats = {
  total: number;
  pending: number;
  failed: number;
  syncing: number;
};

export type SocketLike = {
  emit: (event: string, data: unknown) => void;
  on?: (event: string, callback: (...args: unknown[]) => void) => void;
  off?: (event: string, callback?: (...args: unknown[]) => void) => void;
} | null;

export type CartState = {
  cart: Record<string, CartItem>;
  selectedTable: CartTable | null;
  socket: SocketLike;
  isConnected: boolean;
  restaurantId: number | null;
  addonEditOnlyItemName: string | null;
};

export type CartActions = {
  setSocket: (socket: SocketLike, restaurantId: number | null) => void;
  addToCart: (item: CartItem) => void;
  selectModifierOption: (
    itemName: string,
    groupName: string,
    optionId: number | string
  ) => void;
  removeFromCart: (itemName: string) => void;
  deleteFromCartCompletely: (itemName: string) => void;
  updateAddOnQuantity: (
    itemName: string,
    addonId: number | string,
    quantity: number
  ) => void;
  updateNote: (itemName: string, note: string) => void;
  clearCart: () => void;
  setSelectedTable: (table: CartTable | null) => void;
  assignTable: (table: CartTable | null) => void;
  clearSelectedTable: () => void;
  setAddonEditOnlyItem: (name: string | null) => void;
  clearAddonEditOnlyItem: () => void;
};

export type CartStore = CartState & CartActions;

export type OfflineCartState = {
  ordersQueue: OfflineOrder[];
  socket: SocketLike;
  isConnected: boolean;
  restaurantId: number | null;
  isSyncing: boolean;
  lastSyncTime: Date | string | null;
};

export type OfflineCartActions = {
  setSocket: (socket: SocketLike, restaurantId: number | null) => void;
  initialize: (restaurantId?: number | null) => Promise<void>;
  addOfflineOrder: (
    order: OrderPlacementPayload & { offlineId?: string },
    role?: string
  ) => Promise<OfflineOrder | undefined>;
  updateOrderStatus: (
    offlineId: string,
    newStatus: string
  ) => Promise<void>;
  syncAllPendingOrders: () => Promise<number>;
  syncSingleOrder: (offlineOrder: OfflineOrder) => Promise<void>;
  getSyncStats: () => SyncStats;
  clearQueue: () => Promise<void>;
};

export type OfflineCartStore = OfflineCartState & OfflineCartActions;
