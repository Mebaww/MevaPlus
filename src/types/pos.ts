import { AddOnItem, ModifierGroup, OrderType } from "./cart";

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
  addOns?: AddOnItem[];
  modifierGroups?: ModifierGroup[];
}

export interface OrderItemModifierOptionSummary {
  id: number | string;
  name?: string;
  price?: number;
  quantity?: number;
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
  };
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
  };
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
  visit?: VisitSummary | null;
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

export interface RestaurantSettingsSummary {
  id?: number;
  restaurantId?: number;
  taxRate?: number;
  currencyCode?: string;
  lowStockNotificationsEnabled?: boolean;
  waiterCanMarkVisitAsPaid?: boolean;
}
