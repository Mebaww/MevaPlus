import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager"];
  const rolesWithOverride = ["owner", "manager", "cashier"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session.user.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const body = await req.json();
    const { visitId } = body;

    if (!visitId) {
      return NextResponse.json(
        { success: false, error: "Missing visitId" },
        { status: 400 }
      );
    }

    const updatedVisit = await prisma.$transaction(async (tx) => {
      // Fetch visit with orders and table
      const visit = await tx.visit.findUnique({
        where: { id: visitId },
        include: {
          orders: true,
          table: true,
        },
      });

      if (!visit) {
        throw new Error("Visit not found");
      }

      const canOverrideStatus = rolesWithOverride.includes(session.user.role);

      // Validate visit status
      if (visit.status !== "paid") {
        throw new Error("Visit must be paid before completing orders.");
      }

      // Complete all orders in the visit
      await tx.order.updateMany({
        where: { visitId },
        data: { status: "completed" },
      });

      // Mark visit as completed and free table if assigned
      const finalVisit = await tx.visit.update({
        where: { id: visitId },
        data: {
          status: "closed",
          endedAt: new Date(),
        },
      });

      if (visit.table) {
        await tx.table.update({
          where: { id: visit.table.id },
          data: { status: "available" },
        });
      }

      return finalVisit;
    });

    return NextResponse.json({ success: true, visit: updatedVisit }, { status: 200 });
  } catch (error) {
    console.error("Visit complete error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}
