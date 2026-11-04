import { revalidateTag } from "next/cache";
import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  jsonError,
  jsonSuccess,
  requireTenant,
  toBoundedString,
  toPositiveInt,
} from "@/lib/api";
import { SETUP_STATUS_TAG } from "@/lib/setup-status";
import { validateSection } from "@/lib/tenant-validation";
import type {
  DeleteTableResponse,
  UpdateTableResponse,
} from "@/types/api-contracts";

const ALLOWED_ROLES = ["owner", "manager"];
const SHAPES = new Set(["square", "round", "rectangle"]);

type TableUpdateData = {
  name?: string;
  seats?: number;
  shape?: string;
  sectionId?: number | null;
};

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  const { id: paramId } = await params;
  const tableId = toPositiveInt(paramId);
  if (!tableId) return jsonError("Invalid table ID", 400);

  const existingTable = await prisma.table.findFirst({
    where: { id: tableId, restaurantId: context.restaurantId, isDeleted: false },
  });
  if (!existingTable) return jsonError("Table not found", 404);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const data: TableUpdateData = {};
  if (body.name !== undefined) {
    const name = toBoundedString(body.name, { min: 1, max: 50 });
    if (!name) return jsonError("Table name is invalid", 400);
    data.name = name;
  }
  if (body.seats !== undefined) {
    const seats = toPositiveInt(body.seats);
    if (!seats || seats > 100) {
      return jsonError("Seats must be between 1 and 100", 400);
    }
    data.seats = seats;
  }
  if (body.shape !== undefined) {
    const shape = String(body.shape);
    if (!SHAPES.has(shape)) return jsonError("Invalid table shape", 400);
    data.shape = shape;
  }
  if (body.sectionId !== undefined) {
    const sectionResult = await validateSection(context.restaurantId, body.sectionId);
    if (sectionResult.error) return jsonError(sectionResult.error, 400);
    data.sectionId = sectionResult.id;
  }

  try {
    const table = await prisma.table.update({ where: { id: tableId }, data });
    return jsonSuccess<UpdateTableResponse>({ table });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A table with this name already exists", 409);
    }
    console.error("Update table error:", error);
    return jsonError("Failed to update table", 500);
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
  if (!id) return jsonError("Invalid table ID", 400);

  const existingTable = await prisma.table.findFirst({
    where: { id, restaurantId: context.restaurantId, isDeleted: false },
  });
  if (!existingTable) return jsonError("Table not found", 404);

  if (["on_dine", "reserved"].includes(existingTable.status)) {
    return jsonError("Cannot delete an active table", 400);
  }

  try {
    const [orderCount, visitCount] = await Promise.all([
      prisma.order.count({ where: { tableId: id } }),
      prisma.visit.count({ where: { tableId: id } }),
    ]);

    if (orderCount > 0 || visitCount > 0) {
      await prisma.table.update({
        where: { id },
        data: { isDeleted: true, deletedAt: new Date() },
      });
      revalidateTag(SETUP_STATUS_TAG);
      return jsonSuccess<DeleteTableResponse>(null, {
        message: "Table soft-deleted due to existing history",
      });
    }

    await prisma.table.delete({ where: { id } });
    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<DeleteTableResponse>(null, {
      message: "Table deleted permanently",
    });
  } catch (error) {
    console.error("Delete table error:", error);
    return jsonError("Failed to delete table", 500);
  }
}
