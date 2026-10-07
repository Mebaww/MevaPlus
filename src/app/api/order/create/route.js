import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session || !allowedRoles.includes(session.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const restaurantId = session.user.restaurantId;
  const userId = session.user.id;

  if (!restaurantId) {
    return NextResponse.json(
      { success: false, error: "User is not associated with a restaurant" },
      { status: 400 }
    );
  }

  try {
    const body = await req.json();
    const { type, tableId, guests, createdAt, items } = body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Order items are required" },
        { status: 400 }
      );
    }

    // Determine initial order status
    const initialStatus = "ordered";

    // Calculate total order price (all items, add-ons, modifiers)
    const total = items.reduce((sum, item) => {
      const itemBase = (item.basePrice ?? 0) * (item.quantity ?? 0);
      const addOnsTotal = (item.addOns ?? []).reduce(
        (acc, addon) => acc + (addon.price ?? 0) * (addon.quantity ?? 1),
        0
      );
      const modifiersTotal = (item.modifiers ?? []).reduce((modSum, group) => {
        const groupSum = (group.options ?? []).reduce(
          (optSum, opt) => optSum + (opt.price ?? 0) * (opt.quantity ?? 1),
          0
        );
        return modSum + groupSum;
      }, 0);
      return sum + itemBase + addOnsTotal + modifiersTotal;
    }, 0);

    const newOrder = await prisma.$transaction(
      async (tx) => {
        let visitId = null;

        // Always create/attach to a Visit
        if (type === "dine_in" && tableId) {
          // Verify table exists and belongs to this restaurant
          const table = await tx.table.findFirst({
            where: { id: tableId, restaurantId, isDeleted: false },
          });

          if (!table) {
            throw new Error("Table not found or does not belong to this restaurant");
          }

          // For dine-in: attach to table’s active visit or create new one
          const existingVisit = await tx.visit.findFirst({
            where: { tableId, restaurantId, endedAt: null },
          });

          if (existingVisit) {
            visitId = existingVisit.id;
          } else {
            const newVisit = await tx.visit.create({
              data: { tableId, restaurantId, startedAt: new Date() },
            });
            visitId = newVisit.id;

            await tx.table.update({
              where: { id: tableId },
              data: { status: "on_dine" },
            });
          }
        } else {
          // For delivery/takeaway: just create a new visit
          const newVisit = await tx.visit.create({
            data: { restaurantId, startedAt: new Date(), type: type || "delivery" },
          });
          visitId = newVisit.id;
        }

        // Create the order with items
        const createdOrder = await tx.order.create({
          data: {
            type,
            status: initialStatus,
            guests: guests || 1,
            total,
            ...(createdAt && { createdAt: new Date(createdAt) }),
            ...(tableId && { table: { connect: { id: tableId } } }),
            visit: { connect: { id: visitId } },
            user: { connect: { id: userId } },
            restaurant: { connect: { id: restaurantId } },
            items: {
              create: items.map((item) => {
                const itemBase = (item.basePrice ?? 0) * (item.quantity ?? 0);
                const addOnsTotal = (item.addOns ?? []).reduce(
                  (acc, addon) =>
                    acc + (addon.price ?? 0) * (addon.quantity ?? 1),
                  0
                );
                const modifiersTotal = (item.modifiers ?? []).reduce(
                  (modSum, group) => {
                    const groupSum = (group.options ?? []).reduce(
                      (optSum, opt) =>
                        optSum + (opt.price ?? 0) * (opt.quantity ?? 1),
                      0
                    );
                    return modSum + groupSum;
                  },
                  0
                );

                const itemTotal = itemBase + addOnsTotal + modifiersTotal;

                return {
                  dishId: item.dishId,
                  name: item.name,
                  quantity: item.quantity ?? 0,
                  basePrice: item.basePrice ?? 0,
                  addOnsTotal,
                  totalPrice: itemTotal,
                  note: item.note ?? null,
                  addOns: {
                    create: (item.addOns ?? []).map((addon) => ({
                      addOnId: addon.addOnId ?? addon.id,
                      quantity: addon.quantity ?? 1,
                      name: addon.name,
                      price: addon.price,
                    })),
                  },
                  modifierSelections: {
                    create: (item.modifiers ?? []).flatMap((group) =>
                      (group.options ?? []).map((opt) => ({
                        modifierOption: {
                          connect: { id: opt.modifierOptionId ?? opt.id },
                        },
                        quantity: opt.quantity ?? 1,
                        modifierGroup: { connect: { id: group.groupId } },
                      }))
                    ),
                  },
                };
              }),
            },
          },
          include: {
            items: {
              include: {
                addOns: true,
                modifierSelections: { include: { modifierOption: true } },
              },
            },
            visit: true,
            table: true,
            user: {
              select: { id: true, name: true, personalPhone: true, role: true },
            },
          },
        });

        // Update table status if dine-in
        if (type === "dine_in" && tableId) {
          await tx.table.update({
            where: { id: tableId },
            data: { status: "on_dine" },
          });
        }

        return createdOrder;
      },
      {
        timeout: 15_000, // 15 seconds max transaction time
        maxWait: 5_000,
      }
    );

    return NextResponse.json({ success: true, order: newOrder });
  } catch (err) {
    console.error("Order create error", err);
    return NextResponse.json(
      { success: false, error: "Failed to create order" },
      { status: 500 }
    );
  }
}
