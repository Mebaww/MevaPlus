import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { backendRegistrationSchema } from "@/lib/schema/auth";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";

export async function POST(req) {
  try {
    // Use multipart/form-data for file upload
    const formData = await req.formData();

    // Extract JSON fields
    const dataJson = formData.get("data");
    if (!dataJson) {
      return NextResponse.json(
        { message: "Missing registration data" },
        { status: 400 }
      );
    }
    const body = JSON.parse(dataJson);

    const validationResult = backendRegistrationSchema.safeParse(body);
    if (!validationResult.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: validationResult.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      name,
      email,
      password,
      personalPhone,
      restaurantName,
      primaryPhone,
      secondaryPhone,
    } = validationResult.data;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { message: "Email already exists" },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Upload logo if provided
    let logoUrl = null;
    const logoFile = formData.get("logo");
    if (logoFile && logoFile.size > 0) {
      try {
        const blob = await put(
          `restaurant-logos/${Date.now()}-${logoFile.name}`,
          logoFile,
          {
            access: "public",
            token: process.env.BLOB_READ_WRITE_TOKEN,
          }
        );
        logoUrl = blob.url;
      } catch (err) {
        console.error("Logo upload failed:", err);
        // Optionally fail silently; registration still continues
      }
    }

    // Create user + restaurant transaction with increased timeout
    const result = await prisma.$transaction(
      async (tx) => {
        const newUser = await tx.user.create({
          data: {
            name,
            email,
            password: hashedPassword,
            personalPhone,
            role: "owner",
          },
        });

        const restaurant = await tx.restaurant.create({
          data: {
            name: restaurantName,
            primaryPhone,
            secondaryPhone,
            logo: logoUrl,
            owner: { connect: { id: newUser.id } },
          },
        });
        // Weight units
        const kg = await tx.unit.create({
          data: {
            name: "Kilogram",
            symbol: "kg",
            unitType: "WEIGHT",
            isBaseUnit: true,
            isDefault: true,
            isSystem: true,
            restaurantId: restaurant.id,
          },
        });
        await tx.unit.createMany({
          data: [
            {
              name: "Gram",
              symbol: "g",
              unitType: "WEIGHT",
              baseUnitId: kg.id,
              conversionFactor: 0.001,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Milligram",
              symbol: "mg",
              unitType: "WEIGHT",
              baseUnitId: kg.id,
              conversionFactor: 0.000001,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Pound",
              symbol: "lb",
              unitType: "WEIGHT",
              baseUnitId: kg.id,
              conversionFactor: 0.453592,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Ounce",
              symbol: "oz",
              unitType: "WEIGHT",
              baseUnitId: kg.id,
              conversionFactor: 0.0283495,
              isSystem: true,
              restaurantId: restaurant.id,
            },
          ],
        });

        // Volume units
        const liter = await tx.unit.create({
          data: {
            name: "Liter",
            symbol: "L",
            unitType: "VOLUME",
            isBaseUnit: true,
            isDefault: true,
            isSystem: true,
            restaurantId: restaurant.id,
          },
        });
        await tx.unit.createMany({
          data: [
            {
              name: "Milliliter",
              symbol: "ml",
              unitType: "VOLUME",
              baseUnitId: liter.id,
              conversionFactor: 0.001,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Cup",
              symbol: "cup",
              unitType: "VOLUME",
              baseUnitId: liter.id,
              conversionFactor: 0.24,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Tablespoon",
              symbol: "tbsp",
              unitType: "VOLUME",
              baseUnitId: liter.id,
              conversionFactor: 0.015,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Teaspoon",
              symbol: "tsp",
              unitType: "VOLUME",
              baseUnitId: liter.id,
              conversionFactor: 0.005,
              isSystem: true,
              restaurantId: restaurant.id,
            },
          ],
        });

        // Count units
        const piece = await tx.unit.create({
          data: {
            name: "Piece",
            symbol: "pc",
            unitType: "COUNT",
            isBaseUnit: true,
            isDefault: true,
            isSystem: true,
            restaurantId: restaurant.id,
          },
        });
        await tx.unit.createMany({
          data: [
            {
              name: "Dozen",
              symbol: "dz",
              unitType: "COUNT",
              baseUnitId: piece.id,
              conversionFactor: 12,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Pack",
              symbol: "pk",
              unitType: "COUNT",
              baseUnitId: piece.id,
              conversionFactor: 1,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Box",
              symbol: "bx",
              unitType: "COUNT",
              baseUnitId: piece.id,
              conversionFactor: 1,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Set",
              symbol: "set",
              unitType: "COUNT",
              baseUnitId: piece.id,
              conversionFactor: 1,
              isSystem: true,
              restaurantId: restaurant.id,
            },
          ],
        });

        // Length (for packaging, rolls, etc.)
        const meter = await tx.unit.create({
          data: {
            name: "Meter",
            symbol: "m",
            unitType: "LENGTH",
            isBaseUnit: true,
            isSystem: true,
            restaurantId: restaurant.id,
          },
        });
        await tx.unit.createMany({
          data: [
            {
              name: "Centimeter",
              symbol: "cm",
              unitType: "LENGTH",
              baseUnitId: meter.id,
              conversionFactor: 0.01,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Millimeter",
              symbol: "mm",
              unitType: "LENGTH",
              baseUnitId: meter.id,
              conversionFactor: 0.001,
              isSystem: true,
              restaurantId: restaurant.id,
            },
            {
              name: "Inch",
              symbol: "in",
              unitType: "LENGTH",
              baseUnitId: meter.id,
              conversionFactor: 0.0254,
              isSystem: true,
              restaurantId: restaurant.id,
            },
          ],
        });

        await tx.userSettings.create({
          data: { user: { connect: { id: newUser.id } } },
        });

        await tx.restaurantSettings.create({
          data: { restaurant: { connect: { id: restaurant.id } } },
        });

        await tx.user.update({
          where: { id: newUser.id },
          data: { restaurantId: restaurant.id },
        });

        return { user: newUser, restaurant };
      },
      {
        maxWait: 20000, // max time to wait for transaction to start
        timeout: 60000, // 60 seconds transaction timeout
      }
    );

    return NextResponse.json(
      {
        message: "User Registered",
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          personalPhone: result.user.personalPhone,
          role: result.user.role,
          restaurantId: result.restaurant.id,
        },
        restaurant: result.restaurant,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Registration error:", err);
    if (err.code === "P2028" || err.message?.includes("timeout")) {
      return NextResponse.json(
        { message: "Registration timed out. Please try again." },
        { status: 408 }
      );
    }
    return NextResponse.json({ message: "Server Error" }, { status: 500 });
  }
}
