import { NextRequest } from "next/server";
import prisma, {
  TRANSACTION_OPTIONS,
  isRetryableTransactionError,
} from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { fromCents, multiplyCents, toCents } from "@/lib/money";
import { lockTable, lockVisit, syncVisitStatusFromOrders } from "@/lib/visit-service";
import { broadcastToTenant } from "@/lib/realtime";
import { toRealtimeOrder } from "@/lib/realtime-payloads";
import { Prisma, OrderType } from "@prisma/client";
import type {
  AddOrderAddOnsRequest,
  AddOrderAddOnsResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["cashier", "owner", "manager", "waiter"];

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { restaurantId } = context;

  let body: Partial<AddOrderAddOnsRequest>;
  try {
    body = (await req.json()) as Partial<AddOrderAddOnsRequest>;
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
    const order = await prisma.$transaction(async (tx) => {
      // Consistent lock order: Table -> Visit.
      const snapshot = await tx.visit.findFirst({
        where: { id: visitId, restaurantId },
        select: { tableId: true },
      });
      if (!snapshot) throw new Error("VISIT_NOT_FOUND");
      if (snapshot.tableId) {
        const table = await lockTable(tx, snapshot.tableId, restaurantId);
        if (!table) throw new Error("VISIT_NOT_FOUND");
      }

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
          // The realtime projection renders the table and waiter, so both
          // relations must be part of the payload (toRealtimeOrder enforces it).
          table: true,
          user: {
            select: { id: true, name: true, role: true },
          },
        },
      });

      // Adding a line reopens a visit that was already in billing.
      await syncVisitStatusFromOrders(tx, lockedVisit, restaurantId);

      return order;
    }, TRANSACTION_OPTIONS);

    // The visit aggregate (all orders + items) is read after commit: keeping it
    // inside the transaction extended lock time and risked P2028 on hosted
    // Postgres. The just-created order is already durable here.
    const updatedVisit = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId },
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

    await broadcastToTenant(restaurantId, "order-placed", {
      order: toRealtimeOrder(order),
    });

    return jsonSuccess<AddOrderAddOnsResponse>({
      visit: updatedVisit,
      order,
    });
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (err?.message === "VISIT_NOT_FOUND") {
      return jsonError("Visit not found", 404);
    }
    if (err?.message === "VISIT_ALREADY_PAID") {
      return jsonError("Add-ons cannot be added to a paid or closed visit", 409);
    }
    if (isRetryableTransactionError(error)) {
      return jsonError("Adding add-ons timed out and was rolled back. Please retry.", 503, {
        headers: { "Retry-After": "2" },
      });
    }
    console.error("Visit add-on ordering error:", error);
    return jsonError("Failed to add add-ons", 500);
  }
}
