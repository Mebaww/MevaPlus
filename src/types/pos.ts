import { MenuAddOn, ModifierGroup } from "./cart";
import type { OrderType } from "./cart";

export type { OrderType };

export type TableStatus = "available" | "reserved" | "on_dine";
export type OrderStatus =
  | "ordered"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "cancelled";
export type VisitStatus = "active" | "billing" | "paid" | "closed";
export type PaymentType = "cash" | "card" | "mobile_money" | "other";

export interface Section {
  id: number;
  name: string;
  color?: string | null;
  restaurantId: number;
}

export interface Table {
  id: number;
  name: string;
  seats: number;
  shape?: string | null;
  status: TableStatus;
  restaurantId: number;
  sectionId?: number | null;
  section?: Section | null;
  isDeleted?: boolean;
}

/** Minimal section shape embedded in table admin payloads. */
interface TableSectionSummary {
  id: number;
  name: string;
  color?: string | null;
}

/**
 * Row rendered by the tables admin grid. The setup page loads tables from
 * Prisma, so only the columns needed for display are guaranteed here.
 */
export interface AdminTableRow
  extends Omit<Table, "section" | "isDeleted"> {
  section?: TableSectionSummary | null;
}

/**
 * Accordion group in the tables admin grid. `id` is `"unassigned"` for the
 * synthetic group that holds tables without a section.
 */
export interface TableSectionGroup {
  id: number | "unassigned";
  name: string;
  tables: AdminTableRow[];
}

export interface Category {
  id: number;
  name: string;
  restaurantId?: number;
}

export interface Dish {
  id: number;
  name: string;
  description?: string | null;
  image: string;
  price: number;
  isFasting: boolean;
  available: boolean;
  isDeleted?: boolean;
  categoryId?: number | null;
  category?: Category | null;
  restaurantId: number;
  addOns?: MenuAddOn[];
  modifierGroups?: ModifierGroup[];
}

export interface OrderItemModifierSelection {
  id: number | string;
  modifierGroupId?: number | string;
  modifierOptionId?: number | string;
  quantity?: number;
  modifierGroup?: {
    id: number | string;
    name: string;
  };
  modifierOption?: {
    id: number | string;
    name: string;
    price?: number;
  } | null;
}

export interface OrderItemAddOnSummary {
  id: number | string;
  addOnId?: number | string;
  name: string;
  price?: number;
  quantity: number;
}

export interface OrderItemSummary {
  id: number | string;
  dishId?: number;
  dish?: {
    id: number;
    name: string;
  } | null;
  name: string;
  quantity: number;
  basePrice?: number;
  addOnsTotal?: number;
  totalPrice: number;
  note?: string | null;
  isVoided?: boolean;
  createdAt?: string | Date;
  addOns?: OrderItemAddOnSummary[];
  modifierSelections?: OrderItemModifierSelection[];
}

export interface OrderUserSummary {
  id?: number;
  name?: string | null;
  personalPhone?: string | null;
  role?: string | null;
}

export interface OrderSummary {
  id: number;
  createdAt: string | Date;
  status: OrderStatus;
  type: OrderType;
  guests: number;
  userId: number;
  user?: OrderUserSummary | null;
  tableId?: number | null;
  table?: {
    id?: number;
    name: string;
    status?: TableStatus;
    seats?: number;
  } | null;
  restaurantId: number;
  total: number;
  offlineId?: string | null;
  visitId?: number | null;
  visit?: VisitReference | null;
  items: OrderItemSummary[];
  offline?: boolean;
}

export interface VisitSummary {
  id: number;
  startedAt?: string | Date;
  paidAt?: string | Date | null;
  endedAt?: string | Date | null;
  status: VisitStatus;
  type?: OrderType;
  tableId?: number | null;
  table?: {
    id?: number;
    name: string;
    seats?: number;
    shape?: string | null;
    status?: TableStatus;
  } | null;
  user?: OrderUserSummary | null;
  restaurantId?: number;
  orders: OrderSummary[];
}

/**
 * A visit as embedded in an order payload. Order endpoints only join the
 * visit's scalar fields, so `orders` is optional there.
 */
export type VisitReference = Omit<VisitSummary, "orders"> & {
  orders?: OrderSummary[];
};

export interface RestaurantSettingsSummary {
  id?: number;
  restaurantId?: number;
  taxRate?: number;
  currencyCode?: string;
  lowStockNotificationsEnabled?: boolean;
  waiterCanMarkVisitAsPaid?: boolean;
}
