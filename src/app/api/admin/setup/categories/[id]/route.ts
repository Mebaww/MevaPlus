import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";
import { ADMIN_SETUP_ROLES, readCategoryName } from "@/lib/menu-payloads";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import type {
  DeleteCategoryResponse,
  UpdateCategoryResponse,
} from "@/types/api-contracts";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid category ID", 400);

  const parsed = await readCategoryName(req);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  try {
    const updatedCategory = await prisma.category.updateMany({
      where: {
        id,
        restaurantId: context.restaurantId,
        isDeleted: false,
      },
      data: { name: parsed.data },
    });

    if (updatedCategory.count === 0) {
      return jsonError("Category not found or unauthorized", 404);
    }

    return jsonSuccess<UpdateCategoryResponse>(null);
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A category with this name already exists", 409);
    }
    console.error("Category update failed:", error);
    return jsonError("Failed to update category", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ADMIN_SETUP_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid category ID", 400);

  const existingCategory = await prisma.category.findFirst({
    where: { id, restaurantId: context.restaurantId, isDeleted: false },
    select: { id: true },
  });
  if (!existingCategory) {
    return jsonError("Category not found or unauthorized", 404);
  }

  try {
    await prisma.category.delete({ where: { id } });
    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<DeleteCategoryResponse>(null, {
      message: "Category deleted permanently",
    });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2003") {
      try {
        await prisma.category.update({
          where: { id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });

        revalidateTag(SETUP_STATUS_TAG);
        return jsonSuccess<DeleteCategoryResponse>(null, {
          message: "Category soft-deleted due to existing items",
        });
      } catch (updateError) {
        console.error("Soft delete failed:", updateError);
        return jsonError("Failed to perform soft delete", 500);
      }
    }

    if (err?.code === "P2025") {
      return jsonError("Category not found or unauthorized", 404);
    }

    console.error("Category deletion failed:", error);
    return jsonError("Failed to delete category", 500);
  }
}
