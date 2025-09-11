import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  try {
    const body = await req.json();
    const {
      type,
      status = "pending",
      tableId,
      restaurantId,
      guests,
      createdAt,
      items,
      userId,
    } = body;

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "User ID is required" },
        { status: 400 }
      );
    }

    if (!restaurantId) {
      return NextResponse.json(
        { success: false, error: "Business ID is required" },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Order items are required" },
        { status: 400 }
      );
    }

    // Recalculate total for security, including modifiers
    const total = items.reduce((sum, item) => {
      const price = typeof item.basePrice === "number" ? item.basePrice : 0;
      const quantity = typeof item.quantity === "number" ? item.quantity : 0;
      const itemBasePrice = price * quantity;

      const addOnsTotal = (item.addOns || []).reduce((acc, addon) => {
        const addonPrice = typeof addon.price === "number" ? addon.price : 0;
        const addonQty = typeof addon.quantity === "number" ? addon.quantity : 0;
        return acc + addonPrice * addonQty;
      }, 0);

      const modifiersTotal = (item.modifiers || []).reduce((modSum, group) => {
        const groupSum = (group.options || []).reduce((optSum, opt) => {
          const optPrice = typeof opt.price === "number" ? opt.price : 0;
          const optQty = typeof opt.quantity === "number" ? opt.quantity : 0;
          return optSum + optPrice * optQty;
        }, 0);
        return modSum + groupSum;
      }, 0);

      return sum + itemBasePrice + addOnsTotal + modifiersTotal;
    }, 0);

    const newOrder = await prisma.$transaction(
      async (tx) => {
        let visitId = null;
        let createdOrder;

        if (type === "dine_in" && tableId) {
          const existingVisit = await tx.visit.findFirst({
            where: {
              tableId,
              restaurantId,
              endedAt: null,
            },
          });

          if (existingVisit) {
            visitId = existingVisit.id;
          } else {
            const newVisit = await tx.visit.create({
              data: {
                tableId,
                restaurantId,
                startedAt: new Date(),
              },
            });
            visitId = newVisit.id;
            await tx.table.update({
              where: { id: tableId },
              data: { status: "on_dine" },
            });
          }

          createdOrder = await tx.order.create({
            data: {
              type,
              status,
              ...(createdAt && { createdAt: new Date(createdAt) }),
              guests,
              total,
              ...(tableId && { table: { connect: { id: tableId } } }),
              ...(visitId && { visit: { connect: { id: visitId } } }),
              user: {
                connect: { id: userId },
              },
              restaurant: {
                connect: { id: restaurantId },
              },
              items: {
                create: items.map((item) => ({
                  dishId: item.dishId,
                  name: item.name,
                  quantity: typeof item.quantity === "number" ? item.quantity : 0,
                  basePrice: typeof item.basePrice === "number" ? item.basePrice : 0,
                  addOnsTotal: typeof item.addOnsTotal === "number" ? item.addOnsTotal : 0,
                  totalPrice: typeof item.totalPrice === "number" ? item.totalPrice : 0,
                  note: item.note || null,
                  addOns: {
                    create: (item.addOns || []).map((addon) => ({
                      addOnId: addon.addOnId ?? addon.id,
                      quantity: addon.quantity ?? 1,
                      name: addon.name,
                      price: addon.price,
                    })),
                  },
                  modifierSelections: {
                    create: (item.modifiers || []).flatMap((group) =>
                      (group.options || []).map((opt) => ({
                        modifierOption: {
                          connect: { id: opt.modifierOptionId ?? opt.id },
                        },
                        quantity: opt.quantity ?? 1,
                        modifierGroup: {
                          connect: { id: group.groupId },
                        },
                      }))
                    ),
                  },
                })),
              },
            },
            include: {
              items: {
                include: {
                  addOns: true,
                  modifierSelections: {
                    include: {
                      modifierOption: true,
                    },
                  },
                },
              },
              visit: true,
              table: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  personalPhone: true,
                  role: true
                }
              }
            },
          });
          
          await tx.table.update({
            where: { id: tableId },
            data: {
              status: "on_dine",
              orderId: createdOrder.id,
            },
          });

        } else {
          // Handles "delivery" and other order types
          createdOrder = await tx.order.create({
            data: {
              type,
              status,
              ...(createdAt && { createdAt: new Date(createdAt) }),
              guests,
              total,
              user: {
                connect: { id: userId },
              },
              restaurant: {
                connect: { id: restaurantId },
              },
              items: {
                create: items.map((item) => ({
                  dishId: item.dishId,
                  name: item.name,
                  quantity: typeof item.quantity === "number" ? item.quantity : 0,
                  basePrice: typeof item.basePrice === "number" ? item.basePrice : 0,
                  addOnsTotal: typeof item.addOnsTotal === "number" ? item.addOnsTotal : 0,
                  totalPrice: typeof item.totalPrice === "number" ? item.totalPrice : 0,
                  note: item.note || null,
                  addOns: {
                    create: (item.addOns || []).map((addon) => ({
                      addOnId: addon.addOnId ?? addon.id,
                      quantity: addon.quantity ?? 1,
                      name: addon.name,
                      price: addon.price,
                    })),
                  },
                  modifierSelections: {
                    create: (item.modifiers || []).flatMap((group) =>
                      (group.options || []).map((opt) => ({
                        modifierOption: {
                          connect: { id: opt.modifierOptionId ?? opt.id },
                        },
                        quantity: opt.quantity ?? 1,
                        modifierGroup: {
                          connect: { id: group.groupId },
                        },
                      }))
                    ),
                  },
                })),
              },
            },
            include: {
              items: {
                include: {
                  addOns: true,
                  modifierSelections: {
                    include: {
                      modifierOption: true,
                    },
                  },
                },
              },
              // Don't include visit or table for non-dine_in orders
              user: {
                select: {
                  id: true,
                  name: true,
                  personalPhone: true,
                  role: true
                }
              }
            },
          });
        }
        
        return createdOrder;
      },
      { timeout: 50000 }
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