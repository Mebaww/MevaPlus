import { Prisma, OrderType } from "@prisma/client";

export interface LockedVisitRow {
  id: number;
  status: string;
  type: OrderType;
  tableId: number | null;
}

export async function lockVisit(
  tx: Prisma.TransactionClient,
  visitId: number,
  restaurantId: number
): Promise<LockedVisitRow | null> {
  const rows = await tx.$queryRaw<LockedVisitRow[]>`
    SELECT id, status::text AS status, type::text AS type, "tableId"
    FROM "Visit"
    WHERE id = ${visitId} AND "restaurantId" = ${restaurantId}
    FOR UPDATE
  `;

  return rows[0] || null;
}
