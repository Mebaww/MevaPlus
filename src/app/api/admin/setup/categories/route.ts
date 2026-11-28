import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant } from "@/lib/api";
import { ADMIN_SETUP_ROLES, readCategoryName } from "@/lib/menu-payloads";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import type { CategoryWriteResponse } from "@/types/api-contracts";

export async function POST(req: NextRequest) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const parsed = await readCategoryName(req);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  try {
    const category = await prisma.category.create({
      data: {
        name: parsed.data,
        restaurantId: context.restaurantId,
      },
    });

    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<CategoryWriteResponse>({ category }, { status: 201 });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A category with this name already exists", 409);
    }
    console.error("Category creation failed:", error);
    return jsonError("Failed to create category", 500);
  }
}
