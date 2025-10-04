import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const visitId = parseInt(params.id, 10);

    if (!visitId || isNaN(visitId)) {
      return NextResponse.json(
        { error: "Missing or invalid visitId" },
        { status: 400 }
      );
    }

    const { paymentType } = await req.json();

    const validPaymentTypes = ["cash", "card", "mobile_money", "other"];
    if (!paymentType || !validPaymentTypes.includes(paymentType)) {
      return NextResponse.json(
        { error: "Invalid or missing payment type" },
        { status: 400 }
      );
    }

    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        orders: {
          where: { status: { not: "cancelled" } },
          include: {
            items: {
              where: { isVoided: false },
              include: {
                dish: {
                  include: {
                    addOns: { include: { addOn: true } },
                  },
                },
                addOns: true,
                modifierSelections: { include: { modifierOption: true } },
              },
            },
            user: { select: { id: true, name: true, role: true } },
          },
        },
        table: true,
      },
    });

    if (!visit) {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

    if (["paid", "closed"].includes(visit.status)) {
      return NextResponse.json(
        { error: `Visit is already ${visit.status}` },
        { status: 400 }
      );
    }

    // Compute total
    const totalAmount = visit.orders.reduce(
      (sum, order) => sum + order.total,
      0
    );

    let visitClosed = false;

    // Delivery orders → mark as paid + close immediately
    if (visit.type === "delivery") {
      const updatedVisit = await prisma.visit.update({
        where: { id: visitId },
        data: {
          status: "closed",
          paidAt: new Date(),
          endedAt: new Date(),
          transactions: {
            create: {
              restaurantId: visit.restaurantId,
              amount: totalAmount,
              paymentType,
            },
          },
        },
        include: {
          table: { select: { id: true, name: true, status: true } },
          orders: {
            where: { status: { not: "cancelled" } },
            include: {
              user: { select: { id: true, name: true, role: true } },
              items: {
                where: { isVoided: false },
                include: {
                  dish: {
                    include: {
                      addOns: { include: { addOn: true } },
                    },
                  },
                  addOns: true,
                  modifierSelections: { include: { modifierOption: true } },
                },
              },
            },
          },
          transactions: true,
        },
      });

      // Free the table if exists
      if (updatedVisit.table) {
        await prisma.table.update({
          where: { id: updatedVisit.table.id },
          data: { status: "available" },
        });
      }

      visitClosed = true;

      return NextResponse.json(
        { success: true, visit: updatedVisit, visitClosed },
        { status: 200 }
      );
    }

    // Dine-in → mark as paid only (billing continues until closed)
    const updatedVisit = await prisma.visit.update({
      where: { id: visitId },
      data: {
        status: "paid",
        paidAt: new Date(),
        transactions: {
          create: {
            restaurantId: visit.restaurantId,
            amount: totalAmount,
            paymentType,
          },
        },
      },
      include: {
        table: { select: { id: true, name: true, status: true } },
        orders: {
          where: { status: { not: "cancelled" } },
          include: {
            user: { select: { id: true, name: true, role: true } },
            items: {
              where: { isVoided: false },
              include: {
                dish: {
                  include: {
                    addOns: { include: { addOn: true } },
                  },
                },
                addOns: true,
                modifierSelections: { include: { modifierOption: true } },
              },
            },
          },
        },
        transactions: true,
      },
    });

    return NextResponse.json(
      { success: true, visit: updatedVisit, visitClosed },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to approve visit:", error);

    if (error.code === "P2025") {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
