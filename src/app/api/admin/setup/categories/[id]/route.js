import { addCategorySchema } from "@/lib/schema/forms";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toBoundedString, toPositiveInt } from "@/lib/api";

const ALLOWED_ROLES = ["owner", "manager"];

async function readCategoryName(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return { error: "Invalid JSON body" };
  }

  const parsed = addCategorySchema.safeParse(body);
  if (!parsed.success) {
    return { error: "Category name must be 2-100 characters" };
  }

  const name = toBoundedString(parsed.data.name, { min: 2, max: 100 });
  if (!name) return { error: "Category name must be 2-100 characters" };
  return { name };
}

export async function POST(req) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const parsed = await readCategoryName(req);
  if (parsed.error) return jsonError(parsed.error, 400);

  try {
    const category = await prisma.category.create({
      data: {
        name: parsed.name,
        restaurantId: context.restaurantId,
      },
    });

    return jsonSuccess({ category }, { status: 201 });
  } catch (err) {
    if (err?.code === "P2002") {
      return jsonError("A category with this name already exists", 409);
    }
    console.error("Category creation failed:", err);
    return jsonError("Failed to create category", 500);
  }
}

export async function PUT(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid category ID", 400);

  const parsed = await readCategoryName(req);
  if (parsed.error) return jsonError(parsed.error, 400);

  try {
    const updatedCategory = await prisma.category.updateMany({
      where: {
        id,
        restaurantId: context.restaurantId,
        isDeleted: false,
      },
      data: { name: parsed.name },
    });

    if (updatedCategory.count === 0) {
      return jsonError("Category not found or unauthorized", 404);
    }

    return jsonSuccess(null);
  } catch (err) {
    if (err?.code === "P2002") {
      return jsonError("A category with this name already exists", 409);
    }
    console.error("Category update failed:", err);
    return jsonError("Failed to update category", 500);
  }
}

export async function DELETE(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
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
    return jsonSuccess(null, { message: "Category deleted permanently" });
  } catch (error) {
    if (error?.code === "P2003") {
      try {
        await prisma.category.update({
          where: { id },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
          },
        });

        return jsonSuccess(null, {
          message: "Category soft-deleted due to existing items",
        });
      } catch (updateError) {
        console.error("Soft delete failed:", updateError);
        return jsonError("Failed to perform soft delete", 500);
      }
    }

    if (error?.code === "P2025") {
      return jsonError("Category not found or unauthorized", 404);
    }

    console.error("Category deletion failed:", error);
    return jsonError("Failed to delete category", 500);
  }
}
