import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toBoundedString, toPositiveInt } from "@/lib/api";
import { validateSection } from "@/lib/tenant-validation";

const ALLOWED_ROLES = ["owner", "manager"];
const SHAPES = new Set(["square", "round", "rectangle"]);

export async function POST(req) {
  const context = await requireTenant(ALLOWED_ROLES);
  if (context.error) return context.error;

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const name = toBoundedString(body?.name, { min: 1, max: 50 });
  const seats = toPositiveInt(body?.seats);
  const shape = body?.shape === undefined || body?.shape === null ? "square" : body.shape;

  if (!name) return jsonError("Table name is required", 400);
  if (!seats || seats > 100) return jsonError("Seats must be between 1 and 100", 400);
  if (!SHAPES.has(shape)) return jsonError("Invalid table shape", 400);

  const sectionResult = await validateSection(context.restaurantId, body?.sectionId);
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

    return jsonSuccess({ table }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") return jsonError("A table with this name already exists", 409);
    console.error("Create table error:", error);
    return jsonError("Failed to create table", 500);
  }
}
