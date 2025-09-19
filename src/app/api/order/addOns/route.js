import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager", "waiter"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();
    const { orderId, dishId, addOns } = body;

    if (!orderId || !dishId || !Array.isArray(addOns) || addOns.length === 0) {
      return NextResponse.json(
        { success: false, error: "Missing required fields or add-ons" },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        visit: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404 }
      );
    }

    if (order.status === "completed") {
      return NextResponse.json(
        { success: false, error: "Cannot modify a Approved order" },
        { status: 400 }
      );
    }
    
    // Get add-on info from DB for snapshot
    const addOnIds = addOns.map((a) => a.addOnId);
    const fullAddOns = await prisma.addOn.findMany({
      where: { id: { in: addOnIds } },
    });

    const addOnsWithSnapshot = addOns.map((a) => {
      const found = fullAddOns.find((fa) => fa.id === a.addOnId);
      return {
        addOnId: a.addOnId,
        quantity: a.quantity ?? 1,
        name: found?.name ?? "Unknown",
        price: found?.price ?? 0,
      };
    });

    const addOnsTotal = addOnsWithSnapshot.reduce(
      (sum, a) => sum + (a.price || 0) * (a.quantity || 1),
      0
    );

    let updatedOrder;

    if (order.status === "pending") {
      const existingItem = order.items.find((item) => item.dishId === dishId);

      if (!existingItem) {
        return NextResponse.json(
          { success: false, error: "Dish not found in order" },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        // Delete existing add-ons for this item to prevent duplicates
        await tx.orderItemAddOn.deleteMany({
          where: { orderItemId: existingItem.id },
        });

        updatedOrder = await tx.order.update({
          where: { id: order.id },
          data: {
            // Update the total of the parent order
            total: {
              increment: addOnsTotal - existingItem.addOnsTotal,
            },
            // Update the specific order item
            items: {
              update: {
                where: { id: existingItem.id },
                data: {
                  addOnsTotal: addOnsTotal,
                  totalPrice: existingItem.basePrice + addOnsTotal,
                  // Recreate the add-on entries
                  addOns: {
                    createMany: {
                      data: addOnsWithSnapshot.map((a) => ({
                        addOnId: a.addOnId,
                        quantity: a.quantity,
                        name: a.name,
                        price: a.price,
                      })),
                    },
                  },
                },
              },
            },
          },
          include: {
            items: {
              include: {
                dish: true,
                addOns: true,
                modifierSelections: {
                  include: { modifierOption: true, modifierGroup: true },
                },
              },
            },
          },
        });
      });
    } else if (order.status === "on_dine" || order.status === "confirmed") {
      // Create a new "mini" order for the add-ons
      const newOrderItems = addOnsWithSnapshot.map((a) => ({
        dishId: dishId, // Attach to the original dish
        name: `${order.items.find(i => i.dishId === dishId)?.name} (Add-ons)`,
        quantity: a.quantity,
        basePrice: 0, // Base price is 0 for add-on orders
        addOnsTotal: a.price * a.quantity,
        totalPrice: a.price * a.quantity,
        addOns: {
          create: {
            addOnId: a.addOnId,
            quantity: a.quantity,
            name: a.name,
            price: a.price,
          },
        },
      }));

      updatedOrder = await prisma.order.create({
        data: {
          restaurantId: order.restaurantId,
          visitId: order.visitId,
          tableId: order.tableId,
          total: addOnsTotal,
          status: "pending",
          type: "dine_in",
          guests: 1,
          userId: session?.user?.id,
          items: {
            create: newOrderItems,
          },
        },
        include: {
          items: {
            include: {
              dish: true,
              addOns: true,
              modifierSelections: {
                include: { modifierOption: true, modifierGroup: true },
              },
            },
          },
        },
      });
    }

    return NextResponse.json({ success: true, order: updatedOrder }, { status: 200 });
  } catch (err) {
    console.error("Add-on ordering error:", err);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
} 