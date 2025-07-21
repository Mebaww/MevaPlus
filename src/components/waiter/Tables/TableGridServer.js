import prisma from "@/lib/prisma";
import TableGridClient from "./TableGridClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function TableGrid() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  if (!businessId) {
    return <TableGridClient tables={[]} visits={[]} />;
  }

  try {
    // Fetch tables to display layout, shape, etc.
    const tables = await prisma.table.findMany({
      where: { businessId },
      orderBy: { id: "asc" },
      select: {
        id: true,
        name: true,
        seats: true,
        shape: true,
        status: true,
      },
    });

    // Fetch active visits with all orders and items
    const visits = await prisma.visit.findMany({
      where: {
        businessId,
        endedAt: null, // active visits only
      },
      orderBy: { startedAt: "desc" },
      include: {
        table: true,
        orders: {
          
          select: {
            id: true,
            user: true, // waiter info
            total: true,
            createdAt: true,
            
            status: true,
            items: {
              include: {             
                modifierSelections: {
                  include: {
                    modifierOption: {
                      include: {
                        modifierGroup: true,
                      },
                    },
                    modifierGroup: true,
                  },
                },
                addOns: {
                  include: {
                    addOn: true,
                  },
                },
                dish: {
                  include: {
                    directAddOns: true,
                    ModifierGroup: {
                      include: { options: true },
                    },
                  },
                },
              },
            },
          
          }
        },
      },
    });

    return <TableGridClient tables={tables} visits={visits} />;
  } catch (error) {
    console.error("Error fetching tables or visits data:", error);
    return <TableGridClient tables={[]} visits={[]} />;
  }
}
