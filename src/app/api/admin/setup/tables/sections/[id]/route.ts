import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  jsonError,
  jsonSuccess,
  requireTenant,
  toBoundedString,
  toPositiveInt,
} from "@/lib/api";
import { validateTableIds } from "@/lib/tenant-validation";
import type {
  DeleteSectionResponse,
  UpdateSectionResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["owner", "manager"];

type SectionUpdateData = {
  name?: string;
  color?: string | null;
  tables?: { set: Array<{ id: number }> };
};

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const id = toPositiveInt(paramId);
  if (!id) return jsonError("Invalid section ID", 400);

  const existingSection = await prisma.section.findFirst({
    where: { id, restaurantId: context.restaurantId, isDeleted: false },
  });
  if (!existingSection) return jsonError("Section not found", 404);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const data: SectionUpdateData = {};
  if (body.name !== undefined) {
    const name = toBoundedString(body.name, { min: 2, max: 50 });
    if (!name) return jsonError("Section name must be 2-50 characters", 400);
    data.name = name;
  }
  if (body.color !== undefined) {
    const color =
      body.color === null || body.color === ""
        ? null
        : toBoundedString(String(body.color), { min: 1, max: 30 });
    if (body.color && !color) return jsonError("Invalid section color", 400);
    data.color = color;
  }

  if (Array.isArray(body.tableIds)) {
    const tableResult = await validateTableIds(
      context.restaurantId,
      body.tableIds
    );
    if (tableResult.error) return jsonError(tableResult.error, 400);
    data.tables = {
      set: (tableResult.ids ?? []).map((tableId) => ({ id: tableId })),
    };
  }

  try {
    const section = await prisma.section.update({
      where: { id },
      data,
      include: { tables: true },
    });
    return jsonSuccess<UpdateSectionResponse>({ section });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A section with this name already exists", 409);
    }
    console.error("Update section error:", error);
    return jsonError("Failed to update section", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    await prisma.$transaction(async (tx) => {
      await tx.table.updateMany({
        where: { sectionId: id, restaurantId: context.restaurantId },
        data: { sectionId: null },
      });
      await tx.section.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date() },
      });
    });

    return jsonSuccess<DeleteSectionResponse>(null, {
      message: "Section deleted",
    });
  } catch (error) {
    console.error("Delete section error:", error);
    return jsonError("Failed to delete section", 500);
  }
}
