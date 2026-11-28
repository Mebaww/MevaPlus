import bcrypt from "bcrypt";
import { put } from "@vercel/blob";
import { NextRequest } from "next/server";
import prisma, { TRANSACTION_OPTIONS } from "@/lib/prisma";
import { backendRegistrationSchema } from "@/lib/schema/auth";
import { getClientIp, jsonError, jsonSuccess } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { generateUploadName, validateImageFile } from "@/lib/uploads";
import { DEMO_MODE } from "@/lib/demo";
import { seedDefaultUnits } from "@/lib/default-units";
import type { RegisterResponse } from "@/types/api-contracts";

export async function POST(req: NextRequest) {
  // The demo deployment shares one seeded workspace; never let visitors add
  // restaurants or accounts to it.
  if (DEMO_MODE) {
    return jsonError("Sign-up is disabled in the demo workspace.", 403);
  }

  const limit = rateLimit(`register:${getClientIp(req)}`, {
    windowMs: 60 * 60 * 1000,
    max: 10,
  });
  if (!limit.allowed) {
    return jsonError("Too many registration attempts. Please try again later.", 429, {
      headers: { "Retry-After": String(limit.retryAfterSeconds) },
    });
  }

  try {
    const formData = await req.formData();

    // Extract JSON fields
    const dataJson = formData.get("data");
    if (typeof dataJson !== "string" || !dataJson) {
      return jsonError("Missing registration data", 400);
    }

    let body: unknown;
    try {
      body = JSON.parse(dataJson);
    } catch {
      return jsonError("Invalid registration data", 400);
    }

    const validationResult = backendRegistrationSchema.safeParse(body);
    if (!validationResult.success) {
      return jsonError("Validation failed", 400, {
        details: validationResult.error.flatten().fieldErrors,
      });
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
      return jsonError("Email already exists", 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    let logoUrl: string | null = null;
    const logoFile = formData.get("logo");
    if (logoFile instanceof File && logoFile.size > 0) {
      const upload = await validateImageFile(logoFile);
      if (upload.ok === false) {
        return jsonError(upload.error, 400);
      }

      try {
        const blob = await put(
          `restaurant-logos/${generateUploadName("restaurant-logo", upload.ext)}`,
          upload.bytes,
          {
            access: "public",
            token: process.env.BLOB_READ_WRITE_TOKEN,
            contentType: upload.contentType,
          }
        );
        logoUrl = blob.url;
      } catch (error) {
        console.error("Logo upload failed:", error);
        return jsonError("Logo upload failed", 500);
      }
    }

    // Create user + restaurant + settings atomically.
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
          // New signups only collect one phone number. Reuse it as the
          // restaurant's primary phone; owners can refine this in settings.
          primaryPhone: primaryPhone || personalPhone,
          secondaryPhone: secondaryPhone || null,
          logo: logoUrl,
          owner: { connect: { id: newUser.id } },
        },
      });

      await tx.userSettings.create({
        data: { user: { connect: { id: newUser.id } } },
      });

      await tx.restaurantSettings.create({
        data: { restaurant: { connect: { id: restaurant.id } } },
      });

      // Inventory starts with the standard measurement units so the owner can
      // create ingredients immediately after signing up.
      await seedDefaultUnits(tx, restaurant.id);

      await tx.user.update({
        where: { id: newUser.id },
        data: { restaurantId: restaurant.id },
      });

      return { user: newUser, restaurant };
    }, TRANSACTION_OPTIONS);

    return jsonSuccess<RegisterResponse>(
      {
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          personalPhone: result.user.personalPhone,
          role: result.user.role,
          restaurantId: result.restaurant.id,
        },
        restaurant: {
          id: result.restaurant.id,
          name: result.restaurant.name,
          primaryPhone: result.restaurant.primaryPhone,
          secondaryPhone: result.restaurant.secondaryPhone,
          logo: result.restaurant.logo,
          address: result.restaurant.address,
          ownerId: result.restaurant.ownerId,
        },
      },
      { status: 201, message: "User Registered" }
    );
  } catch (err) {
    const error = err as { code?: string; message?: string };
    if (error?.code === "P2002") {
      return jsonError("Email already exists", 409);
    }
    console.error("Registration error:", err);
    if (error?.code === "P2028" || error?.message?.includes("timeout")) {
      return jsonError("Registration timed out. Please try again.", 408);
    }
    return jsonError("Registration failed", 500);
  }
}
