import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager"];

  if (!session || !allowedRoles.includes(session.user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const { visitId } = await req.json();

    if (!visitId) {
      return NextResponse.json(
        { error: "Missing visitId" },
        { status: 400 }
      );
    }

    // Fetch the visit with necessary data
    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        orders: {
          where: {
            status: { not: "cancelled" }
          }
        },
        table: true,
      },
    });

    if (!visit) {
      return NextResponse.json(
        { error: "Visit not found" },
        { status: 404 }
      );
    }

    //  Validate visit status
    if (visit.status === "closed") {
      return NextResponse.json(
        { error: "Visit is already closed" },
        { status: 400 }
      );
    }

    if (visit.status !== "paid") {
      return NextResponse.json(
        { error: "Visit must be marked as paid before closing" },
        { status: 400 }
      );
    }

    // Update orders (non-cancelled only)
    if (visit.orders.length > 0) {
      await prisma.order.updateMany({
        where: { 
          visitId,
          status: { not: "cancelled" }
        },
        data: { status: "completed" },
      });
    }

    //  Update visit status
    const updatedVisit = await prisma.visit.update({
      where: { id: visitId },
      data: {
        status: "closed",
        endedAt: new Date(),
      },
      include: {
        table: true,
        orders: {
          where: {
            status: { not: "cancelled" }
          },
          include: {
            items: {
              where: { isVoided: false }
            }
          }
        },
      },
    });

    //  Free the table if it exists
    if (visit.table) {
      await prisma.table.update({
        where: { id: visit.table.id }, // Fixed: use visit.table.id instead of visit.tableId
        data: { status: "available" },
      });
    }

    return NextResponse.json({ 
      success: true, 
      visit: updatedVisit 
    }, { status: 200 });

  } catch (error) {
    console.error("Visit complete error:", error);
    
    // Handle specific Prisma errors
    if (error.code === 'P2025') {
      return NextResponse.json(
        { error: "Visit not found" },
        { status: 404 }
      );
    }
    
    if (error.message.includes("already closed") || error.message.includes("must be marked as paid")) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}