import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  if (!session || !allowedRoles.includes(session.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const restaurantId = session.user.restaurantId;
  const { id: rawId } = await params;
  const sectionId = parseInt(rawId, 10);

  if (!sectionId || isNaN(sectionId)) {
    return NextResponse.json({ error: "Invalid section ID" }, { status: 400 });
  }

  try {
    const body = await req.json();
    const { name, tableIds } = body;

    // Verify section belongs to restaurant
    const existing = await prisma.section.findFirst({
      where: { id: sectionId, restaurantId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    // Update section
    const section = await prisma.section.update({
      where: { id: sectionId },
      data: {
        name,
        tables: {
          set: tableIds?.map((id) => ({ id })) || [],
        },
      },
      include: { tables: true },
    });

    return NextResponse.json({ success: true, section }, { status: 200 });
  } catch (err) {
    console.error("Section update error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["owner", "manager"];

  if (!session || !allowedRoles.includes(session.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const restaurantId = session.user.restaurantId;
  const { id: rawId } = await params;
  const sectionId = parseInt(rawId, 10);

  if (!sectionId || isNaN(sectionId)) {
    return NextResponse.json({ error: "Invalid section ID" }, { status: 400 });
  }

  try {
    // Verify section belongs to restaurant
    const existing = await prisma.section.findFirst({
      where: { id: sectionId, restaurantId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    // Soft delete
    const section = await prisma.section.update({
      where: { id: sectionId },
      data: { isDeleted: true, deletedAt: new Date() },
    });

    return NextResponse.json({ success: true, section }, { status: 200 });
  } catch (err) {
    console.error("Section delete error:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

