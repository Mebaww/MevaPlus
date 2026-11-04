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
import type { TableWriteResponse } from "@/types/api-contracts";

const ALLOWED_ROLES = ["owner", "manager"];
const SHAPES = new Set(["square", "round", "rectangle"]);

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const name = toBoundedString(body.name, { min: 1, max: 50 });
  const seats = toPositiveInt(body.seats);
  const shape =
    body.shape === undefined || body.shape === null ? "square" : String(body.shape);

  if (!name) return jsonError("Table name is required", 400);
  if (!seats || seats > 100) return jsonError("Seats must be between 1 and 100", 400);
  if (!SHAPES.has(shape)) return jsonError("Invalid table shape", 400);

  const sectionResult = await validateSection(context.restaurantId, body.sectionId);
  if (sectionResult.error) return jsonError(sectionResult.error, 400);

  try {
    const table = await prisma.table.create({
      data: {
        name,
        seats,
        shape,
        restaurantId: context.restaurantId,
        sectionId: sectionResult.id,
      },
    });

    revalidateTag(SETUP_STATUS_TAG);
    return jsonSuccess<TableWriteResponse>({ table }, { status: 201 });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A table with this name already exists", 409);
    }
    console.error("Create table error:", error);
    return jsonError("Failed to create table", 500);
  }
}
