import prisma from "@/lib/prisma";
import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import AdminTableGrid from "@/components/owner/tables/AdminTableGrid";

const TablesPage = async () => {
  const session = await getServerSession(authOptions as AuthOptions);
  const restaurantId = session?.user?.restaurantId;

  if (!restaurantId) {
    return <div className="p-4 text-muted-foreground">Please log in to view tables.</div>;
  }

  const getTables = await prisma.table.findMany({
    where: { restaurantId, isDeleted: false },
    include: {
      section: {
        select: {
          id: true,
          name: true,
          color: true,
          isDeleted: true,
        },
      },
    },
    orderBy: { id: "asc" },
  });

  const sanitizedTables = getTables.map((table) => ({
    ...table,
    section: table.section && !table.section.isDeleted ? table.section : null,
  }));

  return (
    <div>
      <AdminTableGrid tables={sanitizedTables} />
    </div>
  );
};

export default TablesPage;
