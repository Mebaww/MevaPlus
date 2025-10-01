import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["waiter", "owner", "manager"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  const { visitId } = await req.json();

  if (!visitId) {
    return new Response("Missing visitId", { status: 400 });
  }

  try {
    const existingVisit = await prisma.visit.findUnique({
      where: { id: visitId },
    });

    if (!existingVisit) {
      return new Response("Visit not found", { status: 404 });
    }
    if (existingVisit.endedAt) {
      return new Response("Visit already closed", { status: 400 });
    }
    if (existingVisit.status !== "paid") {
      return new Response("Only paid visits can be closed", { status: 400 });
    }
   
    
    await prisma.visit.update({
      where: { id: visitId },
      data: { endedAt: new Date(), status: "closed" },
    });

    NextResponse.json({ message: "Visit closed successfully" }, { status: 200 });
  } catch (error) {
    console.error("Error closing visit:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}
