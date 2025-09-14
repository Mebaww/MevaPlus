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
      return NextResponse.json({ message: "Missing registration data" }, { status: 400 });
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
      return NextResponse.json({ message: "Email already exists" }, { status: 409 });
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

        await tx.userSettings.create({ data: { user: { connect: { id: newUser.id } } } });

        await tx.restaurantSettings.create({ data: { restaurant: { connect: { id: restaurant.id } } } });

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
