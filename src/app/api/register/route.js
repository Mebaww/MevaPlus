import prisma from "@/lib/prisma";
import bcrypt from "bcrypt";
import { backendRegistrationSchema } from "@/lib/schema/auth";
import { put } from "@vercel/blob";
import { getClientIp, jsonError, jsonSuccess } from "@/lib/api";
import { rateLimit } from "@/lib/rate-limit";
import { generateUploadName, validateImageFile } from "@/lib/uploads";

export async function POST(req) {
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
    if (!dataJson) {
      return jsonError("Missing registration data", 400);
    }
    let body;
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

    let logoUrl = null;
    const logoFile = formData.get("logo");
    if (logoFile && typeof logoFile === "object" && logoFile.size > 0) {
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

    return jsonSuccess(
      {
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
      { status: 201, message: "User Registered" }
    );
  } catch (err) {
    if (err?.code === "P2002") {
      return jsonError("Email already exists", 409);
    }
    console.error("Registration error:", err);
    if (err.code === "P2028" || err.message?.includes("timeout")) {
      return jsonError("Registration timed out. Please try again.", 408);
    }
    return jsonError("Registration failed", 500);
  }
}
