import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET(req) {
  try {
    const session = await getServerSession(authOptions);
    const restaurantId = session?.user?.restaurantId;

    const allowedRoles = ["owner"];

    // Check authentication
    if (!session) {
      return new Response("Unauthorized", { status: 403 });
    }
    if (!allowedRoles.includes(session?.user?.role)) {
      return new Response("Unauthorized", { status: 403 });
    }

    // Fetch all units (system + custom) for the restaurant
    const units = await prisma.unit.findMany({
      where: { restaurantId, isDeleted: false },
      orderBy: [
        { unitType: "asc" },
        { isDefault: "desc" },
        { priority: "asc" },
        { name: "asc" },
      ],
    });

    return NextResponse.json({ success: true, units });
  } catch (error) {
    console.error("Error fetching units:", error);
    return NextResponse.json(
      { error: "Failed to fetch units", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req) {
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
    const restaurantId = session.user.restaurantId;
    const body = await req.json();
    const {
      name,
      symbol,
      unitType,
      isBaseUnit,
      baseUnitId,
      conversionFactor,
      priority,
      isDefault,
    } = body;

    // Validation
    if (!name || !symbol || !unitType) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Only one base unit per type per restaurant
    if (isBaseUnit) {
      const existingBase = await prisma.unit.findFirst({
        where: {
          restaurantId,
          unitType,
          isBaseUnit: true,
          isDeleted: false,
        },
      });
      if (existingBase) {
        return NextResponse.json(
          {
            error: `A base unit already exists for ${unitType}: ${existingBase.name}`,
          },
          { status: 400 }
        );
      }
    }

    let finalBaseUnitId = null;
    let finalConversionFactor = null;

    if (!isBaseUnit) {
      // If user provided baseUnitId, use it; otherwise find default base unit
      if (baseUnitId) {
        finalBaseUnitId = baseUnitId;
      } else {
        const defaultBase = await prisma.unit.findFirst({
          where: { restaurantId, unitType, isBaseUnit: true, isDeleted: false },
        });
        if (!defaultBase) {
          return NextResponse.json(
            {
              error: `No base unit found for ${unitType}. Please create a base unit first.`,
            },
            { status: 400 }
          );
        }
        finalBaseUnitId = defaultBase.id;
      }

      // Conversion factor is required for derived units
      if (!conversionFactor) {
        return NextResponse.json(
          { error: "Derived units require a conversionFactor" },
          { status: 400 }
        );
      }
      finalConversionFactor = parseFloat(conversionFactor);
    }

    // Handle isDefault → only one default per type
    if (isDefault) {
      await prisma.unit.updateMany({
        where: { restaurantId, unitType, isDefault: true },
        data: { isDefault: false },
      });
    }

    const unit = await prisma.unit.create({
      data: {
        name,
        symbol,
        unitType,
        restaurantId,
        isBaseUnit: !!isBaseUnit,
        baseUnitId: finalBaseUnitId,
        conversionFactor: finalConversionFactor,
        priority: priority ?? 0,
        isDefault: !!isDefault,
      },
    });

    return NextResponse.json({ data: unit }, { status: 201 });
  } catch (error) {
    console.error("Error creating unit:", error);
    return NextResponse.json(
      { error: "Something went wrong", details: error.message },
      { status: 500 }
    );
  }
}
