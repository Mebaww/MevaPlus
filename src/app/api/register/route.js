import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { backendRegistrationSchema } from "@/lib/schema/auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    const validationResult = backendRegistrationSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: validationResult.error.flatten().fieldErrors,
        },
        {
          status: 400,
        }
      );
    }

    const { name, email, password, personalPhone, restaurantName, primaryPhone, secondaryPhone } =
      validationResult.data;

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { message: "Email already exists" },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Increased timeout to 30 seconds for the transaction
    const result = await prisma.$transaction(async (tx) => {
     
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
          owner: {
            connect: { id: newUser.id },
          },
        },
      });

      const userSettings = await tx.userSettings.create({
        data: {
          user: {
            connect: { id: newUser.id },
          },
        },
      });

      const restaurantSettings = await tx.restaurantSettings.create({
        data: {
          restaurant: {
            connect: { id: restaurant.id }, // Fixed: changed 'tenant.id' to 'restaurant.id'
          },
        },
      });

      const updatedUser = await tx.user.update({
        where: { id: newUser.id },
        data: {
          restaurantId: restaurant.id,
        },
      });

      return { user: updatedUser, restaurant };
    }, {
      timeout: 30000, // 30 seconds timeout
      maxWait: 20000, // 20 seconds max wait to start
    });

    return NextResponse.json(
      {
        message: "User Registered",
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          personalPhone: result.user.personalPhone, // Fixed: changed 'phone' to 'personalPhone'
          role: result.user.role,
          restaurantId: result.restaurant.id,
        },
        restaurant: result.restaurant,
      },
      {
        status: 201,
      }
    );
  } catch (err) {
    console.error("Registration error:", err);
    
    // Handle transaction timeout specifically
    if (err.code === 'P2028' || err.message?.includes('timeout')) {
      return NextResponse.json(
        { message: "Registration timed out. Please try again." },
        { status: 408 } // 408 Request Timeout
      );
    }
    
    return NextResponse.json({ message: "Server Error" }, { status: 500 });
  }
}