export async function lockVisit(tx, visitId, restaurantId) {
  const rows = await tx.$queryRaw`
    SELECT id, status::text AS status, type::text AS type, "tableId"
    FROM "Visit"
    WHERE id = ${visitId} AND "restaurantId" = ${restaurantId}
    FOR UPDATE
  `;

  return rows[0] || null;
}
