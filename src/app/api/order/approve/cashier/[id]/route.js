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

  const restaurantId = session.user.restaurantId;

  try {
    const { id: rawId } = await params;
    const visitId = parseInt(rawId, 10);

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

    const result = await prisma.$transaction(async (tx) => {
      const visit = await tx.visit.findFirst({
        where: { id: visitId, restaurantId },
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
        throw new Error("NOT_FOUND");
      }

      if (["paid", "closed"].includes(visit.status)) {
        throw new Error(`ALREADY_${visit.status.toUpperCase()}`);
      }

      // Compute total
      const totalAmount = visit.orders.reduce(
        (sum, order) => sum + order.total,
        0
      );

      let visitClosed = false;

      // Delivery orders → mark as paid + close immediately
      if (visit.type === "delivery") {
        const updatedVisit = await tx.visit.update({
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

        // Update all related orders → completed
        await tx.order.updateMany({
          where: { visitId },
          data: { status: "completed" },
        });

        // Free table if exists
        if (updatedVisit.table) {
          await tx.table.update({
            where: { id: updatedVisit.table.id },
            data: { status: "available" },
          });
        }

        visitClosed = true;
        return { visit: updatedVisit, visitClosed };
      }

      // Dine-in → mark as paid only
      const updatedVisit = await tx.visit.update({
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

      return { visit: updatedVisit, visitClosed: false };
    });

    return NextResponse.json(
      { success: true, visit: result.visit, visitClosed: result.visitClosed },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to approve visit:", error);

    if (error.message === "NOT_FOUND" || error.code === "P2025") {
      return NextResponse.json({ error: "Visit not found" }, { status: 404 });
    }

    if (error.message?.startsWith("ALREADY_")) {
      const status = error.message.replace("ALREADY_", "").toLowerCase();
      return NextResponse.json(
        { error: `Visit is already ${status}` },
        { status: 400 }
      );
    }

    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

