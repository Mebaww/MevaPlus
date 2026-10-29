import type { assetType } from "@prisma/client";
import {
  isPlainObject,
  toBoundedString,
  toPositiveInt,
} from "@/lib/api";

export const INVENTORY_ROLES = ["owner", "manager"] as const;
export const MAX_ITEMS_PER_PURCHASE = 200;

export const ASSET_TYPES = new Set<assetType>([
  "EQUIPMENT",
  "UTENSIL",
  "SUPPLY",
  "ELECTRONIC",
  "FURNITURE",
]);

export class PurchaseError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
    this.name = "PurchaseError";
  }
}

export function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toNonNegativeNumber(
  value: unknown,
  fallback: number | null = null
): number | null {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = toNumber(value);
  return parsed !== null && parsed >= 0 ? parsed : null;
}

export function toOptionalString(
  value: unknown,
  max = 255
): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function toDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" && typeof value !== "number") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export interface ParsedIngredientPurchase {
  ingredientId: number | null;
  ingredientName: string | null;
  quantity: number;
  unitId: number;
  unitCost: number;
  category: string | null;
  description: string | null;
  minStock: number;
  trackExpiry: boolean;
  batchNumber: string | null;
  expiryDate: Date | null;
  notes: string | null;
}

export interface ParsedAssetPurchase {
  assetId: number | null;
  assetName: string | null;
  quantity: number;
  unitCost: number;
  assetType: assetType | null;
  serialNumber: string | null;
  warrantyUntil: Date | null;
  location: string | null;
  notes: string | null;
  description: string | null;
  category: string | null;
}

export function parseIngredientPurchases(
  input: unknown[]
): ParsedIngredientPurchase[] {
  return input.map((raw, index) => {
    const label = `Ingredient purchase #${index + 1}`;
    if (!isPlainObject(raw)) {
      throw new PurchaseError(`${label} is invalid`);
    }

    const ingredientId = toPositiveInt(raw.ingredientId);
    const ingredientName = toBoundedString(raw.ingredientName, {
      min: 2,
      max: 100,
    });
    if (!ingredientId && !ingredientName) {
      throw new PurchaseError(
        `${label} needs either an existing ingredient or a name`
      );
    }

    const quantity = toNumber(raw.quantity);
    if (quantity === null || quantity <= 0) {
      throw new PurchaseError(`${label} needs a quantity greater than zero`);
    }

    const unitId = toPositiveInt(raw.unitId);
    if (!unitId) {
      throw new PurchaseError(`${label} needs a valid unit`);
    }

    const unitCost = toNonNegativeNumber(raw.unitCost);
    if (unitCost === null) {
      throw new PurchaseError(`${label} needs a valid unit cost`);
    }

    const minStock = toNonNegativeNumber(raw.minStock, 0);
    if (minStock === null) {
      throw new PurchaseError(`${label} has an invalid minimum stock`);
    }

    const expiryDate = toDate(raw.expiryDate);
    if (raw.expiryDate && !expiryDate) {
      throw new PurchaseError(`${label} has an invalid expiry date`);
    }

    return {
      ingredientId,
      ingredientName,
      quantity,
      unitId,
      unitCost,
      category: toOptionalString(raw.category, 100),
      description: toOptionalString(raw.description, 500),
      minStock,
      trackExpiry: raw.trackExpiry === true,
      batchNumber: toOptionalString(raw.batchNumber, 100),
      expiryDate,
      notes: toOptionalString(raw.notes, 500),
    };
  });
}

export function parseAssetPurchases(input: unknown[]): ParsedAssetPurchase[] {
  return input.map((raw, index) => {
    const label = `Asset purchase #${index + 1}`;
    if (!isPlainObject(raw)) {
      throw new PurchaseError(`${label} is invalid`);
    }

    const assetId = toPositiveInt(raw.assetId);
    const assetName = toBoundedString(raw.assetName, { min: 2, max: 100 });
    if (!assetId && !assetName) {
      throw new PurchaseError(
        `${label} needs either an existing asset or a name`
      );
    }

    const quantity = toNumber(raw.quantity);
    if (quantity === null || !Number.isInteger(quantity) || quantity <= 0) {
      throw new PurchaseError(`${label} needs a whole quantity above zero`);
    }

    const unitCost = toNonNegativeNumber(raw.unitCost);
    if (unitCost === null) {
      throw new PurchaseError(`${label} needs a valid unit cost`);
    }

    const rawType =
      typeof raw.assetType === "string" ? raw.assetType : null;
    const resolvedAssetType =
      rawType && ASSET_TYPES.has(rawType as assetType)
        ? (rawType as assetType)
        : null;
    if (!assetId && !resolvedAssetType) {
      throw new PurchaseError(`${label} needs a valid asset type`);
    }

    const warrantyUntil = toDate(raw.warrantyUntil);
    if (raw.warrantyUntil && !warrantyUntil) {
      throw new PurchaseError(`${label} has an invalid warranty date`);
    }

    return {
      assetId,
      assetName,
      quantity,
      unitCost,
      assetType: resolvedAssetType,
      serialNumber: toOptionalString(raw.serialNumber, 100),
      warrantyUntil,
      location: toOptionalString(raw.location, 100),
      notes: toOptionalString(raw.notes, 500),
      description: toOptionalString(raw.description, 500),
      category: toOptionalString(raw.category, 100),
    };
  });
}

export interface ParsedPurchasePayload {
  supplierId: number | null;
  taxRate: number;
  orderNotes: string;
  ingredientPurchases: ParsedIngredientPurchase[];
  assetPurchases: ParsedAssetPurchase[];
}

/**
 * Validates and normalises a purchase order payload from an HTTP request.
 *
 * Throws `PurchaseError` with a client-safe message when a field is invalid so
 * route handlers can turn it into a 400/404 response.
 */
export function parsePurchasePayload(
  body: unknown,
  { defaultTaxRate = 0 }: { defaultTaxRate?: number } = {}
): ParsedPurchasePayload {
  if (!isPlainObject(body)) {
    throw new PurchaseError("Invalid request body");
  }

  const rawIngredients = body.ingredientPurchases ?? [];
  const rawAssets = body.assetPurchases ?? [];
  if (!Array.isArray(rawIngredients) || !Array.isArray(rawAssets)) {
    throw new PurchaseError(
      "ingredientPurchases and assetPurchases must be arrays"
    );
  }
  if (rawIngredients.length + rawAssets.length === 0) {
    throw new PurchaseError(
      "At least one purchase item is required. Use 'ingredientPurchases' for ingredients or 'assetPurchases' for assets."
    );
  }
  if (
    rawIngredients.length > MAX_ITEMS_PER_PURCHASE ||
    rawAssets.length > MAX_ITEMS_PER_PURCHASE
  ) {
    throw new PurchaseError(
      `A purchase order cannot contain more than ${MAX_ITEMS_PER_PURCHASE} items of one type`
    );
  }

  const taxRate = toNonNegativeNumber(body.taxRate, defaultTaxRate);
  if (taxRate === null || taxRate > 1) {
    throw new PurchaseError("Tax rate must be between 0 and 1");
  }

  let supplierId: number | null = null;
  if (
    body.supplierId !== undefined &&
    body.supplierId !== null &&
    body.supplierId !== ""
  ) {
    supplierId = toPositiveInt(body.supplierId);
    if (!supplierId) throw new PurchaseError("Invalid supplier");
  }

  const ingredientPurchases = parseIngredientPurchases(rawIngredients);
  const assetPurchases = parseAssetPurchases(rawAssets);

  const ingredientKeys = new Set<string>();
  for (const item of ingredientPurchases) {
    const key = item.ingredientId
      ? `id:${item.ingredientId}`
      : `name:${item.ingredientName?.toLowerCase()}`;
    if (ingredientKeys.has(key)) {
      throw new PurchaseError(
        "The same ingredient cannot appear twice in one purchase order"
      );
    }
    ingredientKeys.add(key);
  }

  const assetKeys = new Set<string>();
  for (const item of assetPurchases) {
    const key = item.assetId
      ? `id:${item.assetId}`
      : `name:${item.assetName?.toLowerCase()}`;
    if (assetKeys.has(key)) {
      throw new PurchaseError(
        "The same asset cannot appear twice in one purchase order"
      );
    }
    assetKeys.add(key);
  }

  return {
    supplierId,
    taxRate,
    orderNotes:
      toOptionalString(body.orderNotes, 500) ?? "Direct purchase receive",
    ingredientPurchases,
    assetPurchases,
  };
}

export function isDuplicateOrderNumber(error: unknown) {
  const err = error as { code?: string; meta?: { target?: unknown } };
  if (err?.code !== "P2002") return false;
  const target = err.meta?.target;
  return Array.isArray(target)
    ? target.includes("orderNumber")
    : String(target ?? "").includes("orderNumber");
}
