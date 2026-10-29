/**
 * An add-on as exposed by the menu endpoints. Quantity only exists once the
 * add-on is attached to a cart line, so it is not part of this shape.
 */
export type MenuAddOn = {
  id: number | string;
  name: string;
  price: number | string;
};

export type AddOnItem = MenuAddOn & {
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
  /**
   * Epoch ms when the current sync attempt started. Acts as a lease: an entry
   * still marked `syncing` past the lease window is assumed to belong to a tab
   * that crashed or was closed, and becomes eligible again.
   */
  syncingSince?: number | null;
  actionType: OfflineOrderActionType;
  id?: number | string;
  /** Earliest time this entry may be retried (exponential backoff). */
  nextRetryAt?: string | null;
  /** True once automatic retries are exhausted; a human must retry it. */
  deadLetter?: boolean;
};

export type SyncStats = {
  total: number;
  /** Entries still waiting for a successful sync (dead letters excluded). */
  pending: number;
  /** Entries parked after exhausting retries; they need a manual retry. */
  deadLetter: number;
  /** Entries that failed at least once but are still retrying automatically. */
  failed: number;
  syncing: number;
};

/** Result of a single sync attempt for one queued entry. */
export type SyncOutcome =
  | { status: "synced"; idempotent: boolean }
  | { status: "retry"; error: string }
  | { status: "dead-letter"; error: string };

/** Result of one pass over the queue. */
export type SyncSummary = {
  attempted: number;
  synced: number;
  failed: number;
  deadLettered: number;
  skipped: number;
};

export type CartState = {
  cart: Record<string, CartItem>;
  selectedTable: CartTable | null;
  addonEditOnlyItemName: string | null;
};

export type CartActions = {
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
  restaurantId: number | null;
  isSyncing: boolean;
  lastSyncTime: Date | string | null;
};

export type OfflineCartActions = {
  /**
   * Loads the persisted queue for a restaurant. Re-running it for the same
   * scope is a no-op unless `force` is set, so it never clobbers in-flight
   * state with a stale snapshot.
   */
  initialize: (
    restaurantId?: number | null,
    options?: { force?: boolean }
  ) => Promise<void>;
  /** Persists an order before it is sent, deduplicating on `offlineId`. */
  addOfflineOrder: (
    order: OrderPlacementPayload & { offlineId?: string },
    role?: string
  ) => Promise<OfflineOrder>;
  updateOrderStatus: (
    offlineId: string,
    newStatus: string
  ) => Promise<void>;
  /** Syncs every due entry; concurrent calls share the same run. */
  syncAllPendingOrders: () => Promise<SyncSummary>;
  /** Syncs one entry. Concurrent calls for the same id share one request. */
  syncSingleOrder: (offlineOrder: OfflineOrder) => Promise<SyncOutcome>;
  /** Clears the dead-letter flag and backoff so an entry can retry now. */
  retryOrder: (offlineId: string) => Promise<void>;
  /** Re-arms every dead-lettered entry. Returns how many were reset. */
  retryDeadLetters: () => Promise<number>;
  removeOrder: (offlineId: string) => Promise<void>;
  getSyncStats: () => SyncStats;
  clearQueue: () => Promise<void>;
};

export type OfflineCartStore = OfflineCartState & OfflineCartActions;
