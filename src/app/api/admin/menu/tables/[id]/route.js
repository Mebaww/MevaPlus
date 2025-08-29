import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);
  const { name, seats, shape } = await req.json();

  const allowedRoles = ["owner"];

  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  const table = await prisma.table.create({
    data: {
      name,
      seats,
      shape,
      businessId: session.user.businessId,
    },
  });

  return Response.json(table);
}

export async function PUT(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "owner") {
    return new Response("Unauthorized", { status: 401 });
  }

  const { name, seats, shape } = await req.json();

  try {
    const updated = await prisma.table.update({
      where: { id: Number(params.id) },
      data: { name, seats: Number(seats), shape },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "owner") {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    await prisma.table.delete({
      where: { id: Number(params.id) },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
