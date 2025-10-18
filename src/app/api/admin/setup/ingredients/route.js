import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

// GET all ingredients
export async function GET() {

  const session = await getServerSession(authOptions)
  const restaurantId = session?.user?.restaurantId
  const allowedRoles = ["owner", "manager"];  
      // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  try {
    const ingredients = await prisma.ingredient.findMany({
      where: { 
        restaurantId,
        isDeleted: false 
      },
      include: {
        unit: true,
      },
      orderBy: { name: 'asc' }
    });

    return NextResponse.json({ success: true, data: ingredients });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Failed to fetch ingredients" },
      { status: 500 }
    );
  }
}

// CREATE new ingredient (no stock yet)
export async function POST(req) {
  
  const session = await getServerSession(authOptions)
  const restaurantId = session?.user?.restaurantId
  const allowedRoles = ["owner", "manager"];
    // Check authentication
  if (!session) {
    return new Response("Unauthorized", { status: 403 });
  }
  if (!allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }
  try {
    const body = await req.json();
    const { name, description, category, unitId, costPerUnit = 0, minStock = 0, trackExpiry = false } = body;

    if (!name || !unitId) {
      return NextResponse.json(
        { success: false, error: "Name and unit are required" },
        { status: 400 }
      );
    }

    const ingredient = await prisma.ingredient.create({
      data: {
        name,
        description,
        category,
        unitId,
        costPerUnit,    // Expected cost for future purchases
        minStock,       // For low stock alerts
        trackExpiry,
        restaurantId: 5,
        currentStock: 0, // Always start at 0
        stockStatus: 'OUT_OF_STOCK', // No stock yet
      },
      include: {
        unit: true,
      },
    });

    return NextResponse.json(
      { success: true, data: ingredient },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating ingredient:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create ingredient" },
      { status: 500 }
    );
  }
}