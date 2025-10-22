import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function GET(req) {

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
  try {
    const suppliers = await prisma.supplier.findMany({
      where: {
        restaurantId,
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
        contactPerson: true,
        phone: true,
        email: true,
        address: true,
        type: true,
        isActive: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return NextResponse.json({
      success: true,
      data: suppliers,
      count: suppliers.length,
    });
  } catch (error) {
    console.error("Error fetching suppliers:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch suppliers",
        message: error.message,
      },
      { status: 500 }
    );
  }
}

export async function POST(req) {
 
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

  try {
    const body = await req.json();
    const {
      name,
      contactPerson = null,
      phone,
      email = null,
      address = null,
      type = null,
    } = body;

    // Validation 1: Check required fields
    if (!name || !phone) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields",
          details: "Name and phone are required",
        },
        { status: 400 }
      );
    }

    // Validation 2: Validate name length
    if (name.length < 2 || name.length > 100) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid name length",
          details: "Name must be between 2 and 100 characters",
        },
        { status: 400 }
      );
    }

    // Validation 3: Validate phone format (basic validation)
    const phoneRegex = /^[0-9+\-\s()]{10,15}$/;
    if (!phoneRegex.test(phone.toString())) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid phone format",
          details: "Phone number must be valid and between 10-15 characters",
        },
        { status: 400 }
      );
    }

    // Validation 4: Validate email format if provided
    if (email && !isValidEmail(email)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid email format",
        },
        { status: 400 }
      );
    }

    // Validation 5: Check for duplicate supplier name
    const existingSupplier = await prisma.supplier.findFirst({
      where: {
        name: name.trim(),
        restaurantId,
        isDeleted: false,
      },
    });

    if (existingSupplier) {
      return NextResponse.json(
        {
          success: false,
          error: "Supplier already exists",
          details: `A supplier with name "${name}" already exists`,
        },
        { status: 409 } // 409 Conflict
      );
    }

    // Validation 6: Check for duplicate phone if provided
    if (phone) {
      const existingPhone = await prisma.supplier.findFirst({
        where: {
          phone: phone.toString(),
          restaurantId,
          isDeleted: false,
        },
      });

      if (existingPhone) {
        return NextResponse.json(
          {
            success: false,
            error: "Phone number already registered",
            details:
              "This phone number is already associated with another supplier",
          },
          { status: 409 }
        );
      }
    }

    // Validation 7: Check for duplicate email if provided
    if (email) {
      const existingEmail = await prisma.supplier.findFirst({
        where: {
          email: email.toLowerCase().trim(),
          restaurantId,
          isDeleted: false,
        },
      });

      if (existingEmail) {
        return NextResponse.json(
          {
            success: false,
            error: "Email already registered",
            details: "This email is already associated with another supplier",
          },
          { status: 409 }
        );
      }
    }

    // Create the supplier
    const newSupplier = await prisma.supplier.create({
      data: {
        name: name.trim(),
        contactPerson: contactPerson ? contactPerson.trim() : null,
        phone: phone.toString(),
        email: email ? email.toLowerCase().trim() : null,
        address: address ? address.trim() : null,
        type: type ? type.trim() : null,

        restaurantId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        contactPerson: true,
        phone: true,
        email: true,
        address: true,
        type: true,
        isActive: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: newSupplier,
        message: "Supplier created successfully",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating supplier:", error);

    // Handle Prisma specific errors
    if (error.code === "P2002") {
      return NextResponse.json(
        {
          success: false,
          error: "Database constraint violation",
          details: "A supplier with this unique identifier already exists",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Failed to create supplier",
        message: error.message,
      },
      { status: 500 }
    );
  }
}

// Helper function to validate email
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}
