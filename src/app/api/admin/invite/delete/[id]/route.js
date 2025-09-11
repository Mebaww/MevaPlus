import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner"];

  // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: "Invite ID is required" }, { status: 400 });
    }

    // Find the invite to delete
    const invite = await prisma.invite.findUnique({
      where: { id: parseInt(id) },
    });

    if (!invite) {
      return NextResponse.json({ error: "Invite not found" }, { status: 404 });
    }

    // Ensure invite belongs to the same tenant
    if (invite.restaurantId !== session.user.restaurantId) {
      return NextResponse.json({ error: "Unauthorized to delete this invite" }, { status: 403 });
    }

    // Delete the invite
    await prisma.invite.delete({ where: { id: parseInt(id) } });

    return NextResponse.json({ success: true, message: "Invite deleted successfully" }, { status: 200 });
  } catch (error) {
    console.error("Error deleting invite:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
