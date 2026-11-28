export type UnitType = "WEIGHT" | "VOLUME" | "COUNT" | "LIQUID" | "LENGTH";

export interface InventoryUnit {
  id: number;
  name: string;
  symbol: string;
  unitType: UnitType | string;
  baseUnitId?: number | null;
  conversionFactor?: number | null;
  isDefault?: boolean;
  isSystem?: boolean;
  isBaseUnit?: boolean;
  priority?: number;
  restaurantId?: number;
  isDeleted?: boolean;
  deletedAt?: string | Date | null;
}

export interface InventoryIngredient {
  id: number;
  name: string;
  description?: string | null;
  category?: string | null;
  restaurantId?: number;
  currentStock?: number;
  minStock?: number;
  maxStock?: number | null;
  unitId: number;
  costPerUnit?: number;
  stockStatus?: string;
  isActive?: boolean;
  isDeleted?: boolean;
  unit?: InventoryUnit;
}

export interface RecipeItemPayload {
  ingredientId: number;
  quantity: number;
  unitId: number;
  isOptional?: boolean;
  notes?: string | null;
  wasteFactor?: number;
}

/** Untrusted recipe item as received from an HTTP request. */
export interface RecipeItemInput {
  ingredientId?: number | string;
  quantity?: number | string;
  unitId?: number | string;
  isOptional?: boolean;
  notes?: string | null;
  wasteFactor?: number | string;
}

export interface RecipeItemDraft {
  ingredientId: string;
  quantity: string;
  unitId: string;
  isOptional: boolean;
  notes: string;
  wasteFactor: number;
}

export interface RecipeItem {
  id: number;
  ingredientId: number;
  quantity: number;
  unitId: number;
  isOptional?: boolean;
  notes?: string | null;
  wasteFactor?: number;
  ingredient?: InventoryIngredient;
  unit?: InventoryUnit;
}
