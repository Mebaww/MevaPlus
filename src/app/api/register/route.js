import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { backendRegistrationSchema } from "@/lib/schema/auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    const body = await req.json();
    // Use the backend-specific schema which does NOT include confirmPassword
    const validationResult = backendRegistrationSchema.safeParse(body);

    if (!validationResult.success) {
      // If validation fails, return a 400 Bad Request with detailed errors
      return NextResponse.json(
        {
          message: "Validation failed",
          errors: validationResult.error.flatten().fieldErrors, // Provides errors per field
        },
        {
          status: 400,
        }
      );
    }
    // Destructure validated data (confirmPassword is not in validationResult.data)
    const { name, email, password, phone, business_name, phone1, phone2 } =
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

    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          phone,
          role: "owner",
        },
      });

      const business = await tx.business.create({
        data: {
          business_name,
          phone1,
          phone2,
          owner: {
            connect: { id: newUser.id },
          },
        },
      });

      const updatedUser = await tx.user.update({
        where: { id: newUser.id },
        data: {
          businessId: business.id,
        },
      });
      return { user: updatedUser, business };
    });

    return NextResponse.json(
      {
        message: "User Registered",
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          phone: result.user.phone,
          role: result.user.role,
          businessId: result.business.id,
        },
        business: result.business,
      },
      {
        status: 201,
      }
    );
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json(
      { message: "Server Error" },
      { status: 500 }
    );
  }
}
