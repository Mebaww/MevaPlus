import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import {
  jsonError,
  jsonSuccess,
  requireTenant,
  toBoundedString,
} from "@/lib/api";
import { validateTableIds } from "@/lib/tenant-validation";
import type { SectionWriteResponse } from "@/types/api-contracts";

const ALLOWED_ROLES = ["owner", "manager"];

export async function POST(req: NextRequest) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const name = toBoundedString(body.name, { min: 2, max: 50 });
  if (!name) return jsonError("Section name must be 2-50 characters", 400);

  const color =
    body.color === undefined || body.color === null || body.color === ""
      ? null
      : toBoundedString(String(body.color), { min: 1, max: 30 });
  if (body.color && !color) return jsonError("Invalid section color", 400);

  const tableResult = await validateTableIds(
    context.restaurantId,
    body.tableIds ?? []
  );
  if (tableResult.error) return jsonError(tableResult.error, 400);

  try {
    const section = await prisma.section.create({
      data: {
        name,
        color,
        restaurantId: context.restaurantId,
        tables: { connect: (tableResult.ids ?? []).map((id) => ({ id })) },
      },
      include: { tables: true },
    });

    return jsonSuccess<SectionWriteResponse>({ section }, { status: 201 });
  } catch (error) {
    const err = error as { code?: string };
    if (err?.code === "P2002") {
      return jsonError("A section with this name already exists", 409);
    }
    console.error("Create section error:", error);
    return jsonError("Failed to create section", 500);
  }
}
