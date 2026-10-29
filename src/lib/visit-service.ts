import { Prisma } from "@prisma/client";
import { lockVisit, type LockedVisitRow } from "@/lib/visit-lock";

export { lockVisit };
export type { LockedVisitRow };

export interface LockedTableRow {
  id: number;
  status: string;
}

/**
 * Locks a table row for the duration of the transaction, validating that the
 * table belongs to the caller's tenant.
 *
 * All code paths that change a table's occupancy or release it **must** take
 * this lock first. A consistent lock order (Table -> Order -> Visit) prevents
 * the lost-update and table-released-while-open races.
 */
export async function lockTable(
  tx: Prisma.TransactionClient,
  tableId: number,
  restaurantId: number
): Promise<LockedTableRow | null> {
  const rows = await tx.$queryRaw<LockedTableRow[]>`
    SELECT id, status::text AS status
    FROM "Table"
    WHERE id = ${tableId}
      AND "restaurantId" = ${restaurantId}
      AND "isDeleted" = false
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

export interface LockedOrderRow {
  id: number;
  status: string;
  visitId: number | null;
}

/** Locks an order row inside the current tenant. */
export async function lockOrder(
  tx: Prisma.TransactionClient,
  orderId: number,
  restaurantId: number
): Promise<LockedOrderRow | null> {
  const rows = await tx.$queryRaw<LockedOrderRow[]>`
    SELECT id, status::text AS status, "visitId"
    FROM "Order"
    WHERE id = ${orderId} AND "restaurantId" = ${restaurantId}
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

/**
 * Returns the single open visit for a table, if any.
 *
 * A partial unique index (`Visit_one_open_per_table_key`) guarantees there can
 * never be more than one, so we can safely take the first row.
 */
export async function findOpenVisitForTable(
  tx: Prisma.TransactionClient,
  tableId: number,
  restaurantId: number
): Promise<LockedVisitRow | null> {
  const rows = await tx.$queryRaw<LockedVisitRow[]>`
    SELECT id, status::text AS status, type::text AS type, "tableId"
    FROM "Visit"
    WHERE "tableId" = ${tableId}
      AND "restaurantId" = ${restaurantId}
      AND "endedAt" IS NULL
    ORDER BY "startedAt" DESC
    LIMIT 1
    FOR UPDATE
  `;

  return rows[0] ?? null;
}

/**
 * Marks a table available, but only when no open visit still references it.
 *
 * Callers must hold the table row lock (see `lockTable`). The check runs inside
 * the same transaction as the visit close, so a concurrent order cannot slip in
 * between the two writes.
 */
export async function releaseTableIfIdle(
  tx: Prisma.TransactionClient,
  tableId: number,
  restaurantId: number
): Promise<boolean> {
  const openVisits = await tx.visit.count({
    where: { tableId, restaurantId, endedAt: null },
  });

  if (openVisits > 0) return false;

  await tx.table.updateMany({
    where: { id: tableId, restaurantId, status: { not: "available" } },
    data: { status: "available" },
  });

  return true;
}

/**
 * Recomputes an open visit's status from the orders that are still alive.
 *
 * A visit is `billing` only once **every** non-cancelled order has been
 * served/completed, and returns to `active` when new work is added. Paid and
 * closed visits are terminal and never move backwards.
 *
 * Callers must hold the visit row lock (see `lockVisit`) and must call this
 * inside the same transaction as the order write, otherwise a concurrent
 * order can flip the status back.
 */
export async function syncVisitStatusFromOrders(
  tx: Prisma.TransactionClient,
  visit: LockedVisitRow,
  restaurantId: number
): Promise<LockedVisitRow["status"] | null> {
  if (visit.status === "paid" || visit.status === "closed") return visit.status;

  const orders = await tx.order.findMany({
    where: { visitId: visit.id, restaurantId, status: { not: "cancelled" } },
    select: { status: true },
  });

  // No live orders means the cancellation path owns the outcome (it closes
  // the visit or releases the table).
  if (orders.length === 0) return visit.status;

  const allServed = orders.every(
    (order) => order.status === "served" || order.status === "completed"
  );
  const nextStatus = allServed ? "billing" : "active";

  if (nextStatus !== visit.status) {
    await tx.visit.update({
      where: { id: visit.id },
      data: { status: nextStatus },
    });
  }

  return nextStatus;
}

/**
 * Closes a visit once every order on it has been cancelled.
 *
 * The visit must already be locked by the caller.
 */
export async function closeVisitIfFullyCancelled(
  tx: Prisma.TransactionClient,
  visit: LockedVisitRow,
  restaurantId: number
): Promise<boolean> {
  if (visit.status === "paid" || visit.status === "closed") return false;

  const orders = await tx.order.findMany({
    where: { visitId: visit.id, restaurantId },
    select: { status: true },
  });

  if (orders.length === 0) return false;
  if (!orders.every((order) => order.status === "cancelled")) return false;

  await tx.visit.update({
    where: { id: visit.id },
    data: { status: "closed", endedAt: new Date() },
  });

  if (visit.tableId) {
    await releaseTableIfIdle(tx, visit.tableId, restaurantId);
  }

  return true;
}
