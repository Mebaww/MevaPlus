import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { addFoodSchema } from "@/lib/schema/forms";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { validateCategory } from "@/lib/tenant-validation";
import { ADMIN_SETUP_ROLES } from "@/lib/menu-payloads";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import type { DishWriteResponse } from "@/types/api-contracts";

export async function POST(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const parsed = addFoodSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Validation failed", 400, {
      details: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const categoryResult = await validateCategory(
    context.restaurantId,
    parsed.data.categoryId
  );
  if (categoryResult.error) return jsonError(categoryResult.error, 400);

  try {
    const dish = await prisma.dish.create({
      data: {
        name: parsed.data.name,
        price: parsed.data.price,
        description: parsed.data.description,
        categoryId: categoryResult.id,
        isFasting: parsed.data.isFasting,
        available: parsed.data.isAvailable,
        image: parsed.data.imageUrl,
        restaurantId: context.restaurantId,
      },
    });

    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<DishWriteResponse>({ dish }, { status: 201 });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A dish with this name already exists", 409);
    }
    console.error("Create dish error:", error);
    return jsonError("Failed to create dish", 500);
  }
}
