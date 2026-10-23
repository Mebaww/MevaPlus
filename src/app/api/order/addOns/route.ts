import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { fromCents, multiplyCents, toCents } from "@/lib/money";
import { lockVisit } from "@/lib/visit-lock";
import { Prisma, OrderType } from "@prisma/client";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];

interface AddOnSelectionInput {
  addOnId?: number | string;
  id?: number | string;
  quantity?: number;
}

interface AddOnsRequestBody {
  visitId?: number | string;
  dishId?: number | string;
  addOns?: AddOnSelectionInput[];
}

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { restaurantId } = context;

  let body: AddOnsRequestBody;
  try {
    body = (await req.json()) as AddOnsRequestBody;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const visitId = toPositiveInt(body?.visitId);
  const dishId = toPositiveInt(body?.dishId);
  const addOns = Array.isArray(body?.addOns) ? body.addOns : null;

  if (!visitId || !dishId || !addOns) {
    return jsonError("visitId, dishId, and addOns are required", 400);
  }

  const dish = await prisma.dish.findFirst({
    where: { id: dishId, restaurantId, isDeleted: false },
    select: { id: true },
  });

  if (!dish) {
    return jsonError("Dish not found in this restaurant", 400);
  }

  const requestedQuantities = new Map<number, number>();
  for (const addOn of addOns) {
    const addOnId = toPositiveInt(addOn?.addOnId ?? addOn?.id);
    const quantity = toPositiveInt(addOn?.quantity) ?? 0;
    if (!addOnId || quantity <= 0) continue;
    requestedQuantities.set(addOnId, (requestedQuantities.get(addOnId) || 0) + quantity);
  }

  if (requestedQuantities.size === 0) {
    return jsonError("No add-ons selected", 400);
  }

  const addOnRecords = await prisma.addOn.findMany({
    where: {
      id: { in: [...requestedQuantities.keys()] },
      restaurantId,
      isDeleted: false,
    },
  });

  if (addOnRecords.length !== requestedQuantities.size) {
    return jsonError("One or more add-ons are not available for this restaurant", 400);
  }

  const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];
  let totalCents = 0;

  for (const addOn of addOnRecords) {
    const quantity = requestedQuantities.get(addOn.id) ?? 0;
    const priceCents = toCents(addOn.price);
    const lineCents = multiplyCents(addOn.price, quantity);

    if (priceCents === null || priceCents < 0 || lineCents === null) {
      return jsonError("An add-on has an invalid price", 400);
    }

    totalCents += lineCents;
    if (!Number.isSafeInteger(totalCents)) {
      return jsonError("Order total is too large", 400);
    }

    orderItems.push({
      name: `${addOn.name} (Add-on)`,
      quantity: 1,
      basePrice: 0,
      addOnsTotal: fromCents(lineCents),
      totalPrice: fromCents(lineCents),
      dish: { connect: { id: dishId } },
      addOns: {
        create: {
          addOnId: addOn.id,
          quantity,
          name: addOn.name,
          price: fromCents(priceCents),
        },
      },
    });
  }

  const total = fromCents(totalCents);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const lockedVisit = await lockVisit(tx, visitId, restaurantId);
      if (!lockedVisit) throw new Error("VISIT_NOT_FOUND");
      if (["paid", "closed"].includes(lockedVisit.status)) {
        throw new Error("VISIT_ALREADY_PAID");
      }

      const visit = await tx.visit.findUnique({
        where: { id: visitId },
        include: {
          orders: {
            where: { status: { not: "cancelled" } },
            select: { guests: true },
            take: 1,
          },
        },
      });

      const order = await tx.order.create({
        data: {
          restaurantId,
          visitId,
          tableId: lockedVisit.tableId,
          total,
          status: "ordered",
          type: lockedVisit.type as OrderType,
          guests: visit?.orders[0]?.guests || 1,
          userId: Number(context.user.id),
          items: { create: orderItems },
        },
        include: {
          items: {
            include: {
              dish: true,
              addOns: true,
              modifierSelections: { include: { modifierOption: true, modifierGroup: true } },
            },
          },
        },
      });

      const updatedVisit = await tx.visit.findUnique({
        where: { id: visitId },
        include: {
          orders: {
            include: {
              items: {
                include: { dish: true, addOns: true, modifierSelections: true },
              },
            },
          },
        },
      });

      return { order, updatedVisit };
    });

    return jsonSuccess({ visit: result.updatedVisit, order: result.order });
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err?.message === "VISIT_NOT_FOUND") {
      return jsonError("Visit not found", 404);
    }
    if (err?.message === "VISIT_ALREADY_PAID") {
      return jsonError("Add-ons cannot be added to a paid or closed visit", 409);
    }
    console.error("Visit add-on ordering error:", error);
    return jsonError("Failed to add add-ons", 500);
  }
}
