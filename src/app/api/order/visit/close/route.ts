import { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { jsonError, jsonSuccess, requireTenant, toPositiveInt } from "@/lib/api";

interface CloseVisitRequestBody {
  visitId?: number | string;
}

export async function PATCH(req: NextRequest) {
  const context = await requireTenant(["waiter", "owner", "manager"]);
  if (context.error) return context.error;
  const { restaurantId } = context;

  let body: CloseVisitRequestBody;
  try {
    body = (await req.json()) as CloseVisitRequestBody;
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const visitId = toPositiveInt(body.visitId);
  if (!visitId) return jsonError("Missing or invalid visitId", 400);

  try {
    const existingVisit = await prisma.visit.findFirst({
      where: { id: visitId, restaurantId },
    });

    if (!existingVisit) {
      return jsonError("Visit not found or access denied", 404);
    }
    if (existingVisit.endedAt || existingVisit.status === "closed") {
      return jsonError("Visit already closed", 400);
    }
    if (existingVisit.status !== "paid") {
      return jsonError("Only paid visits can be closed", 400);
    }

    const closed = await prisma.$transaction(async (tx) => {
      const claimed = await tx.visit.updateMany({
        where: { id: visitId, restaurantId, status: "paid", endedAt: null },
        data: { endedAt: new Date(), status: "closed" },
      });

      if (claimed.count === 0) return false;

      if (existingVisit.tableId) {
        await tx.table.update({
          where: { id: existingVisit.tableId },
          data: { status: "available" },
        });
      }

      return true;
    });

    if (!closed) {
      return jsonError("Visit status changed concurrently; refresh and retry", 409);
    }

    return jsonSuccess(null, { message: "Visit closed successfully" });
  } catch (error) {
    console.error("Error closing visit:", error);
    return jsonError("Failed to close visit", 500);
  }
}
