import type {
  Category,
  Dish,
  OrderStatus,
  OrderSummary,
  PaymentType,
  RestaurantSettingsSummary,
  Section,
  Table,
  VisitReference,
  VisitSummary,
} from "./pos";

/**
 * Shared request/response contracts for the MevaPlus HTTP API.
 *
 * Both the route handlers (`src/app/api/**`) and the browser clients import
 * these types, so a change to a payload shape breaks the build on both sides
 * instead of silently producing `undefined` at runtime.
 *
 * Routes always answer with an envelope:
 *   success -> { success: true, data: T, message?: string }
 *   failure -> { success: false, error: string, details?: unknown }
 * `src/lib/api-client.ts` unwraps the envelope, so the types below describe
 * the `data` member only.
 */

// ---------------------------------------------------------------------------
// POS: reads
// ---------------------------------------------------------------------------

export interface CashierVisitsResponse {
  ongoingVisits: VisitSummary[];
  billingVisits: VisitSummary[];
}

/** `GET /api/order/get` */
export type OrderListResponse = OrderSummary[];

/** `GET /api/kitchen/[restaurantId]` */
export type KitchenOrdersResponse = OrderSummary[];

/** `GET /api/waiter/dishes` and `GET /api/waiter/delivery` */
export interface MenuResponse {
  categories: Category[];
  allDishes: Dish[];
  orders: OrderSummary[];
}

/** `GET /api/waiter/tables` */
export interface TablesResponse {
  tables: Table[];
  visits: VisitSummary[];
  settings: RestaurantSettingsSummary | null;
}

// ---------------------------------------------------------------------------
// POS: order lifecycle
// ---------------------------------------------------------------------------

export interface CreateOrderItemAddOnRequest {
  addOnId: number;
  /** Legacy alias still accepted by the create route. */
  id?: number | string;
  quantity: number;
}

export interface CreateOrderItemModifierOptionRequest {
  modifierOptionId: number;
  /** Legacy alias still accepted by the create route. */
  id?: number | string;
  quantity: number;
}

export interface CreateOrderItemModifierGroupRequest {
  groupId: number;
  /** Legacy alias still accepted by the create route. */
  id?: number | string;
  options: CreateOrderItemModifierOptionRequest[];
}

/**
 * The only fields an order line needs on the wire.
 *
 * Prices, names and totals are deliberately absent: the server recomputes them
 * from the menu so a client can never influence what a guest is charged.
 */
export interface CreateOrderItemRequest {
  dishId: number;
  quantity: number;
  note?: string | null;
  addOns?: CreateOrderItemAddOnRequest[];
  modifiers?: CreateOrderItemModifierGroupRequest[];
}

/**
 * `POST /api/order/create`
 *
 * Use `toCreateOrderRequest()` to build this from the cart; it drops
 * presentation-only fields before they reach the network.
 */
export interface CreateOrderRequest {
  type: "dine_in" | "delivery";
  tableId?: number | null;
  guests?: number;
  offlineId?: string;
  userId?: number | null;
  items: CreateOrderItemRequest[];
}

export interface CreateOrderResponse {
  order: OrderSummary;
  /** Present when an `offlineId` was replayed after a successful create. */
  idempotent?: boolean;
}

/** `POST /api/order/cancel` */
export interface CancelOrderRequest {
  orderId: number | string;
}

export type CancelOrderResponse = OrderSummary | null;

/** `PATCH /api/cashier/manage/order` */
export interface ManageOrderRequest {
  orderId: number | string;
  visitId?: number | string;
  newStatus: OrderStatus;
}

export type ManageOrderResponse = OrderSummary | null;

/** `PATCH /api/order/serve/[id]` */
export type ServeOrderResponse = OrderSummary | null;

/** `PATCH /api/kitchen/[id]` */
export interface UpdateKitchenOrderRequest {
  status: "preparing" | "ready";
}

export type UpdateKitchenOrderResponse = OrderSummary;

/** `POST /api/order/addOns` */
export interface AddOrderAddOnsRequest {
  visitId: number | string;
  dishId: number | string;
  addOns: Array<{
    addOnId?: number | string;
    id?: number | string;
    quantity?: number;
    /** Accepted for compatibility with the cart payload. */
    name?: string;
    price?: number | string;
  }>;
}

export interface AddOrderAddOnsResponse {
  visit: VisitSummary | null;
  order: OrderSummary;
}

// ---------------------------------------------------------------------------
// POS: payment + visit lifecycle
// ---------------------------------------------------------------------------

/** `PATCH /api/order/approve/cashier/[visitId]` */
export interface ApproveVisitPaymentRequest {
  paymentType: PaymentType;
  verificationId?: number | string | null;
}

export interface ApproveVisitPaymentResponse {
  visit: VisitSummary | null;
  visitClosed?: boolean;
}

/** `POST /api/order/complete` */
export interface CompleteVisitRequest {
  visitId?: number | string;
  orderId?: number | string;
}

export interface CompleteVisitResponse {
  visit: VisitSummary | null;
}

/** `PATCH /api/order/visit/close` */
export interface CloseVisitRequest {
  visitId: number | string;
}

export interface CloseVisitResponse {
  visit: VisitReference | null;
}

/** `PATCH /api/payments/verify` — re-exported contract from `types/payment.ts` */
export type { PaymentVerifySuccessResponse } from "./payment";

// ---------------------------------------------------------------------------
// Account / settings
// ---------------------------------------------------------------------------

export interface AccountUser {
  id: number;
  name: string;
  email: string;
  personalPhone?: string | null;
  role: string;
}

/** `GET /api/user/info` */
export interface UserInfoResponse {
  id?: number;
  userId?: number;
  theme: string;
  preferredLanguage: string;
  notificationsEnabled: boolean;
  user: AccountUser;
}

/** `PATCH /api/{waiter,cashier,kitchen}/settings/update` */
export interface UpdateUserSettingsRequest {
  theme?: "light" | "dark" | "system";
  preferredLanguage?: "English" | "Amharic" | "Afaan Oromo";
  notificationsEnabled?: boolean;
}

export interface UpdateUserSettingsResponse {
  settings: {
    id: number;
    userId: number;
    theme: string;
    preferredLanguage: string;
    notificationsEnabled: boolean;
  };
}

/** `POST /api/user/changePassword` */
export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

export type ChangePasswordResponse = null;

// ---------------------------------------------------------------------------
// Realtime
// ---------------------------------------------------------------------------

/** `GET /api/socket/token` */
export interface SocketTokenResponse {
  token: string;
  restaurantId: number;
  expiresIn: number;
}

// ---------------------------------------------------------------------------
// Admin setup (CRUD)
// ---------------------------------------------------------------------------

export interface CreateAddOnRequest {
  name: string;
  price: number;
  restaurantId?: number | null;
  dishIds: number[];
  recipeItems?: Array<{
    ingredientId: number;
    quantity: number;
    unitId: number;
    isOptional?: boolean;
    notes?: string | null;
    wasteFactor?: number;
  }>;
}

export interface AddOnWriteResponse {
  addon: {
    id: number;
    name: string;
    price: number;
    restaurantId: number;
  };
}

export interface ModifierGroupWriteRequest {
  name: string;
  required: boolean;
  minSelect: number;
  maxSelect: number;
  dishIds: number[];
  restaurantId?: number | null;
  options: Array<{
    id?: number;
    name: string;
    price: number;
    recipeItems?: Array<{
      ingredientId: number;
      quantity: number;
      unitId: number;
      isOptional?: boolean;
      notes?: string | null;
      wasteFactor?: number;
    }>;
  }>;
}

export interface ModifierGroupWriteResponse {
  modifierGroup: {
    id: number;
    name: string;
    required: boolean;
    minSelect: number;
    maxSelect: number;
    restaurantId: number;
  };
}

export type DeleteAddOnResponse = null;
export type DeleteModifierGroupResponse = null;

// ---------------------------------------------------------------------------
// Restaurant profile & settings
// ---------------------------------------------------------------------------

/** Shape returned by `GET/PATCH /api/admin/restaurant/profile`. */
export interface RestaurantProfile {
  name: string;
  logo: string | null;
  primaryPhone: string;
  secondaryPhone: string | null;
  address: string | null;
  owner: { name: string } | null;
}

export type RestaurantProfileResponse = RestaurantProfile;

/** Full `RestaurantSettings` row. */
export interface RestaurantSettingsRecord {
  id: number;
  restaurantId: number;
  taxRate: number;
  currencyCode: string;
  lowStockNotificationsEnabled: boolean;
  trackIngredients: boolean;
  waiterCanMarkVisitAsPaid: boolean;
}

export type RestaurantSettingsResponse = RestaurantSettingsRecord;
export type UpdateRestaurantSettingsResponse = RestaurantSettingsRecord;

export interface UpdateRestaurantSettingsRequest {
  taxRate?: number;
  currencyCode?: string;
  lowStockNotificationsEnabled?: boolean;
  trackIngredients?: boolean;
  waiterCanMarkVisitAsPaid?: boolean;
}

/** Lightweight setup counts used by staff-facing empty states. */
export interface SetupStatusResponse {
  categories: number;
  dishes: number;
  tables: number;
  team: number;
}

// ---------------------------------------------------------------------------
// Team management & invitations
// ---------------------------------------------------------------------------

export type TeamRole = "waiter" | "kitchen" | "cashier" | "manager";

export interface TeamMember {
  id: number;
  name: string;
  email: string;
  personalPhone: string;
  role: string;
  restaurantId?: number | null;
}

export interface UpdateTeamMemberRequest {
  name?: string;
  phone?: string;
  email?: string;
  role?: TeamRole;
}

export type UpdateTeamMemberResponse = TeamMember;
export type DeleteTeamMemberResponse = null;

export interface InviteRecord {
  id: number;
  name: string | null;
  email: string;
  role: string;
  token: string;
  restaurantId: number;
  accepted: boolean;
  expiresAt: string | Date;
  createdAt: string | Date;
}

export interface CreateInviteRequest {
  email: string;
  role: TeamRole;
}

export interface CreateInviteResponse {
  invite: InviteRecord;
  inviteLink: string;
  /** False when the invite was created but the email could not be delivered. */
  emailSent: boolean;
}

export type DeleteInviteResponse = null;

/** `GET /api/invite/[token]` */
export interface InviteDetailsResponse {
  email: string;
  role: string;
  restaurantName?: string | null;
  restaurantLogo?: string | null;
}

export interface InviteSignupRequest {
  token: string;
  name: string;
  phone: string;
  password: string;
  confirmPassword: string;
  confirmInfo: true;
}

export interface InviteSignupResponse {
  userId: number;
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

export interface RegisterResponse {
  user: {
    id: number;
    name: string;
    email: string;
    personalPhone: string;
    role: string;
    restaurantId: number;
  };
  restaurant: {
    id: number;
    name: string;
    primaryPhone: string;
    secondaryPhone: string | null;
    logo: string | null;
    address: string | null;
    ownerId: number;
  };
}

// ---------------------------------------------------------------------------
// Infrastructure
// ---------------------------------------------------------------------------

/** `GET /api/health` */
export interface HealthResponse {
  status: "ok";
  timestamp: string;
}

/** `GET /api/images` */
export type ImagesResponse = string[];

// ---------------------------------------------------------------------------
// Admin setup: categories
// ---------------------------------------------------------------------------

export interface CreateCategoryRequest {
  name: string;
}

export interface CategoryWriteResponse {
  category: Category;
}

export interface UpdateCategoryRequest {
  name: string;
}

export type UpdateCategoryResponse = null;
export type DeleteCategoryResponse = null;

// ---------------------------------------------------------------------------
// Admin setup: dishes
// ---------------------------------------------------------------------------

/** Wire shape accepted by `POST /api/admin/setup/dishes`. */
export interface CreateDishRequest {
  name: string;
  price: number;
  description?: string;
  /** Category id as submitted by the form; the server validates it. */
  categoryId: string;
  isAvailable: boolean;
  isFasting: boolean;
  imageUrl: string;
}

export interface DishWriteResponse {
  dish: Dish;
}

export interface UpdateDishRequest {
  name?: string;
  price?: number;
  description?: string;
  categoryId?: number;
  isAvailable?: boolean;
  isFasting?: boolean;
  imageUrl?: string;
}

export type UpdateDishResponse = DishWriteResponse;
export type DeleteDishResponse = null;

// ---------------------------------------------------------------------------
// Admin setup: tables & sections
// ---------------------------------------------------------------------------

export interface CreateTableRequest {
  name: string;
  seats: number;
  shape?: string;
  sectionId?: number | null;
}

export interface TableWriteResponse {
  table: Table;
}

export interface UpdateTableRequest {
  name?: string;
  seats?: number;
  shape?: string;
  sectionId?: number | null;
}

export type UpdateTableResponse = TableWriteResponse;
export type DeleteTableResponse = null;

export interface CreateSectionRequest {
  name: string;
  restaurantId?: number | null;
  tableIds?: number[];
}

export interface SectionWriteResponse {
  section: Section & { tables?: Table[] };
}

export interface UpdateSectionRequest {
  name?: string;
  tableIds?: number[];
}

export type UpdateSectionResponse = SectionWriteResponse;
export type DeleteSectionResponse = null;
