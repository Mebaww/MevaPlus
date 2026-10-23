import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toBoundedString, toPositiveInt } from "@/lib/api";
import { validateTableIds } from "@/lib/tenant-validation";

const ALLOWED_ROLES = ["owner", "manager"];

export async function PATCH(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid section ID", 400);

  const existingSection = await prisma.section.findFirst({
    where: { id, restaurantId: context.restaurantId, isDeleted: false },
  });
  if (!existingSection) return jsonError("Section not found", 404);

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const data = {};
  if (body.name !== undefined) {
    const name = toBoundedString(body.name, { min: 2, max: 50 });
    if (!name) return jsonError("Section name must be 2-50 characters", 400);
    data.name = name;
  }
  if (body.color !== undefined) {
    const color = body.color === null || body.color === ""
      ? null
      : toBoundedString(String(body.color), { min: 1, max: 30 });
    if (body.color && !color) return jsonError("Invalid section color", 400);
    data.color = color;
  }

  if (Array.isArray(body.tableIds)) {
    const tableResult = await validateTableIds(context.restaurantId, body.tableIds);
    if (tableResult.error) return jsonError(tableResult.error, 400);
    data.tables = { set: tableResult.ids.map((tableId) => ({ id: tableId })) };
  }

  try {
    const section = await prisma.section.update({
      where: { id },
      data,
      include: { tables: true },
    });
    return jsonSuccess({ section });
  } catch (error) {
    if (error?.code === "P2002") return jsonError("A section with this name already exists", 409);
    console.error("Update section error:", error);
    return jsonError("Failed to update section", 500);
  }
}

export async function DELETE(req, { params }) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid section ID", 400);

  const existingSection = await prisma.section.findFirst({
    where: { id, restaurantId: context.restaurantId, isDeleted: false },
  });
  if (!existingSection) return jsonError("Section not found", 404);

  try {
    const section = await prisma.$transaction(async (tx) => {
      await tx.table.updateMany({
        where: { sectionId: id, restaurantId: context.restaurantId },
        data: { sectionId: null },
      });
      return tx.section.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date() },
      });
    });

    return jsonSuccess({ section });
  } catch (error) {
    console.error("Delete section error:", error);
    return jsonError("Failed to delete section", 500);
  }
}
