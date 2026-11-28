import type { Prisma } from "@prisma/client";
import { convertUnit } from "@/lib/unitConversions";
import type { InventoryUnit } from "@/types/inventory";

/**
 * Deducts recipe ingredients from stock for a single order.
 *
 * The kitchen deducts when an order is marked ready and the cashier path can
 * deduct when a visit is closed, so the operation must be idempotent. Any
 * existing movement for the order means the stock was already consumed.
 */

const RECIPE_INCLUDE = {
  ingredient: { include: { unit: true } },
  unit: true,
} as const;

const ORDER_STOCK_INCLUDE = {
  items: {
    where: { isVoided: false },
    include: {
      dish: {
        include: {
          recipeItems: {
            where: { isDeleted: false },
            include: RECIPE_INCLUDE,
          },
        },
      },
      addOns: {
        include: {
          addOn: {
            include: {
              AddOnRecipe: {
                where: { isDeleted: false },
                include: RECIPE_INCLUDE,
              },
            },
          },
        },
      },
      modifierSelections: {
        include: {
          modifierOption: {
            include: {
              ModifierOptionRecipe: {
                where: { isDeleted: false },
                include: RECIPE_INCLUDE,
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRecipes = Prisma.OrderGetPayload<{
  include: typeof ORDER_STOCK_INCLUDE;
}>;

export interface StockConsumptionResult {
  /** False when tracking is off or the order was already consumed. */
  consumed: boolean;
  movements: number;
  warnings: string[];
}

interface ConsumeOptions {
  restaurantId: number;
  orderId: number;
  userId: number;
}

interface RecipeRow {
  quantity: number;
  unitId: number;
  ingredient: {
    id: number;
    name: string;
    unitId: number;
    costPerUnit: number;
    minStock: number;
    currentStock: number;
    unit: InventoryUnit;
  } | null;
  unit: InventoryUnit | null;
}

interface ConsumptionLine {
  ingredientId: number;
  ingredientName: string;
  quantity: number;
  unitId: number;
  unitSymbol: string;
  costPerUnit: number;
  minStock: number;
  currentStock: number;
  note: string;
}

function recipeLine(
  recipe: RecipeRow,
  multiplier: number,
  note: string
): ConsumptionLine | null {
  const { ingredient, unit } = recipe;
  const ingredientUnit = ingredient?.unit;
  if (!ingredient || !unit || !ingredientUnit) return null;

  // Recipe quantities are normally stored in the ingredient's base unit, but
  // imports and older rows may use another compatible unit.
  const quantity =
    recipe.unitId === ingredient.unitId
      ? recipe.quantity
      : convertUnit(recipe.quantity, recipe.unitId, ingredient.unitId, [
          unit,
          ingredientUnit,
        ]);

  return {
    ingredientId: ingredient.id,
    ingredientName: ingredient.name,
    quantity: quantity * multiplier,
    unitId: ingredient.unitId,
    unitSymbol: ingredient.unit.symbol,
    costPerUnit: ingredient.costPerUnit || 0,
    minStock: ingredient.minStock || 0,
    currentStock: ingredient.currentStock,
    note,
  };
}

function collectLines(order: OrderWithRecipes): {
  lines: ConsumptionLine[];
  warnings: string[];
} {
  const lines: ConsumptionLine[] = [];
  const warnings: string[] = [];

  for (const item of order.items) {
    const dishMultiplier = Number(item.quantity) || 0;
    if (dishMultiplier <= 0) continue;

    const dishName = item.dish?.name ?? "Dish";

    for (const recipe of item.dish?.recipeItems ?? []) {
      const line = recipeLine(
        recipe,
        dishMultiplier,
        `${dishName} ×${dishMultiplier}`
      );
      if (!line) {
        warnings.push(`Missing ingredient for ${dishName}`);
        continue;
      }
      lines.push(line);
    }

    for (const selection of item.modifierSelections ?? []) {
      const option = selection.modifierOption;
      if (!option) continue;
      const multiplier = dishMultiplier * (Number(selection.quantity) || 1);

      for (const recipe of option.ModifierOptionRecipe ?? []) {
        const line = recipeLine(
          recipe,
          multiplier,
          `${option.name} modifier with ${dishName}`
        );
        if (!line) {
          warnings.push(`Missing ingredient for modifier ${option.name}`);
          continue;
        }
        lines.push(line);
      }
    }

    for (const addOnItem of item.addOns ?? []) {
      const addOn = addOnItem.addOn;
      if (!addOn) continue;
      const multiplier =
        dishMultiplier * (Number(addOnItem.quantity) || 1);

      for (const recipe of addOn.AddOnRecipe ?? []) {
        const line = recipeLine(
          recipe,
          multiplier,
          `${addOn.name} add-on with ${dishName}`
        );
        if (!line) {
          warnings.push(`Missing ingredient for add-on ${addOn.name}`);
          continue;
        }
        lines.push(line);
      }
    }
  }

  return { lines, warnings };
}

function stockStatusFor(currentStock: number, minStock: number) {
  if (currentStock <= 0) return "OUT_OF_STOCK" as const;
  if (currentStock <= minStock) return "LOW_STOCK" as const;
  return "IN_STOCK" as const;
}

export async function consumeStockForOrder(
  tx: Prisma.TransactionClient,
  options: ConsumeOptions
): Promise<StockConsumptionResult> {
  const { restaurantId, orderId, userId } = options;

  const settings = await tx.restaurantSettings.findUnique({
    where: { restaurantId },
    select: { trackIngredients: true },
  });

  if (!settings?.trackIngredients) {
    return { consumed: false, movements: 0, warnings: [] };
  }

  const existing = await tx.stockMovement.count({ where: { orderId } });
  if (existing > 0) {
    return { consumed: false, movements: 0, warnings: [] };
  }

  const order = await tx.order.findFirst({
    where: { id: orderId, restaurantId },
    include: ORDER_STOCK_INCLUDE,
  });

  if (!order) {
    return { consumed: false, movements: 0, warnings: [] };
  }

  const { lines, warnings } = collectLines(order);
  if (lines.length === 0) {
    return { consumed: false, movements: 0, warnings };
  }

  let movements = 0;

  for (const line of lines) {
    if (line.quantity <= 0) continue;

    if (line.currentStock < line.quantity) {
      warnings.push(
        `${line.ingredientName}: has ${line.currentStock}, needs ${line.quantity} ${line.unitSymbol}`
      );
    }

    // Decrement relative to the current row value, not the value read before
    // the transaction started. That keeps concurrent orders from losing stock.
    const updated = await tx.ingredient.update({
      where: { id: line.ingredientId },
      data: { currentStock: { decrement: line.quantity } },
      select: { currentStock: true, minStock: true },
    });

    const previousStock = updated.currentStock + line.quantity;
    const newStock = updated.currentStock;
    const nextStatus = stockStatusFor(newStock, updated.minStock ?? 0);

    await tx.ingredient.update({
      where: { id: line.ingredientId },
      data: { stockStatus: nextStatus },
      select: { id: true },
    });

    await tx.stockMovement.create({
      data: {
        movementType: "CONSUMPTION",
        restaurantId,
        ingredientId: line.ingredientId,
        unitId: line.unitId,
        quantity: line.quantity,
        previousStock,
        newStock,
        cost: line.quantity * line.costPerUnit,
        orderId,
        userId: order.userId ?? userId,
        notes: `${line.note} (${line.quantity} ${line.unitSymbol})`,
      },
    });

    movements += 1;
  }

  return { consumed: movements > 0, movements, warnings };
}
