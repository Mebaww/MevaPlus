import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const role = session?.user?.role;

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const allowedRoles = ["cashier", "owner", "manager", "waiter"];
  if (!allowedRoles.includes(role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const visitId = parseInt(params.id, 10);
    if (!visitId || isNaN(visitId)) {
      return NextResponse.json({ error: "Invalid visitId" }, { status: 400 });
    }

    const { paymentType } = await req.json();
    const validPaymentTypes = ["cash", "card", "mobile_money", "other"];
    if (!paymentType || !validPaymentTypes.includes(paymentType)) {
      return NextResponse.json({ error: "Invalid payment type" }, { status: 400 });
    }

    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        table: true,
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

    // ✅ Waiter permission check
    if (role === "waiter") {
      const settings = await prisma.restaurantSettings.findUnique({
        where: { restaurantId: visit.restaurantId },
        select: { allowWaiterMarkVisitPaid: true },
      });

      if (!settings?.allowWaiterMarkVisitPaid) {
        return NextResponse.json(
          {
            error:
              "Waiters are not allowed to mark visits as paid. Ask a cashier or manager.",
          },
          { status: 403 }
        );
      }
    }

    // Compute total
    const totalAmount = visit.orders.reduce((sum, order) => sum + order.total, 0);

    let visitClosed = false;

    // 🚚 Delivery visits: mark as closed immediately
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

      await prisma.order.updateMany({
        where: { visitId },
        data: { status: "completed" },
      });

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

    // 🍽 Dine-in: mark as paid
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
    console.error("Failed to mark visit as paid:", error);
    if (error.code === "P2025") {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
