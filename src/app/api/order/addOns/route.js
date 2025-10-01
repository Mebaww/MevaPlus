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
    // 1. EXPECT visitId instead of orderId and dishId
    const { visitId, dishId, addOns } = body;

    if (!visitId || !Array.isArray(addOns)) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields (visitId or addOns array)",
        },
        { status: 400 }
      );
    }

    // 2. Find the active visit
    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        table: true,
      },
    });

    if (!visit || visit.status === "closed") {
      return NextResponse.json(
        { success: false, error: "Active visit not found or is closed" },
        { status: 404 }
      );
    }

    // Filter for addOns with quantity > 0
    const addOnsToOrder = addOns.filter((a) => a.quantity > 0);

    if (addOnsToOrder.length === 0) {
      // If the user submits an empty list, it means they are trying to remove all.
      // We need a specific logic for REMOVING add-ons if needed, but for now,
      // let's prevent submitting an empty order.
      return NextResponse.json(
        { success: false, error: "No add-ons selected" },
        { status: 400 }
      );
    }

    // Get add-on info from DB for snapshot
    const addOnIds = addOnsToOrder.map((a) => a.addOnId);
    const fullAddOns = await prisma.addOn.findMany({
      where: { id: { in: addOnIds } },
    });

    const addOnsWithSnapshot = addOnsToOrder.map((a) => {
      const found = fullAddOns.find((fa) => fa.id === a.addOnId);
      return {
        addOnId: a.addOnId,
        quantity: a.quantity,
        name: found?.name ?? "Unknown Add-on",
        price: found?.price ?? 0,
      };
    });

    const addOnsTotal = addOnsWithSnapshot.reduce(
      (sum, a) => sum + (a.price || 0) * (a.quantity || 1),
      0
    );

    // 3. Create a new "Add-ons" Order
    // This order will have one OrderItem for each add-on type selected.
    const newOrderItems = addOnsWithSnapshot.map((a) => ({
      // Use a generic placeholder dishId/name or simply 'Add-on' item.
      // We'll use the Add-on name for simplicity.
      // NOTE: If your schema REQUIRES dishId, you might need to use a dummy ID.
      // Assuming we can use a descriptive name instead of a specific dish for items.
      // If your schema requires `dishId` on OrderItem, you must select an arbitrary one
      // from the visit or use a known "Add-on Placeholder" dish ID.
      // For now, let's omit `dishId` if the schema allows, or use the first dish's ID
      // as a placeholder if required. Let's assume schema allows omitting for simplicity.
      // If it requires `dishId`, replace the next line with a placeholder dishId.
      // dishId: visit.orders[0]?.items[0]?.dishId, // Placeholder if required
      name: `${a.name} (Add-on)`,
      quantity: 1, // Quantity of the order item is 1
      basePrice: 0,
      dishId: dishId,
      addOnsTotal: a.price * a.quantity,
      totalPrice: a.price * a.quantity,
      // The actual quantity is stored in the addOns relation
      addOns: {
        create: {
          addOnId: a.addOnId,
          quantity: a.quantity,
          name: a.name,
          price: a.price,
        },
      },
    }));

    const newOrder = await prisma.order.create({
      data: {
        restaurantId: visit.restaurantId,
        visitId: visit.id,
        tableId: visit.tableId,
        total: addOnsTotal,
        status: "served", 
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

    // 4. Return the updated visit object (and the new order)
    const updatedVisit = await prisma.visit.findUnique({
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

    return NextResponse.json(
      { success: true, visit: updatedVisit, order: newOrder },
      { status: 200 }
    );
  } catch (err) {
    console.error("Visit Add-on ordering error:", err);
    return NextResponse.json(
      { success: false, error: "Server error" },
      { status: 500 }
    );
  }
}
