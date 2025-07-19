
import prisma from "@/lib/prisma";
import TableGridClient from "./TableGridClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export default async function TableGrid() {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  if (!businessId) {
    return <TableGridClient tables={[]} />;
  }

  try {
    const tables = await prisma.table.findMany({
      where: { businessId },
      orderBy: { id: "asc" },
      select: {
        id: true,
        name: true,
        seats: true,
        shape: true,
        status: true,
        orderId: true,
        orders: {
          where: { status: "pending" },
          take: 1,
          select: {
            id: true,
            total: true,
            status: true,
            items: {
              select: {
                id: true,
                dishId: true,
                name: true,
                quantity: true,
                basePrice: true,
                totalPrice: true,
                addOnsTotal: true,
                note: true,
                addOns: {
                  include: {
                    addOn: true,
                  },
                },
                dish: {
                  select: {
                    id: true,
                    name: true,
                    description: true,
                    price: true,
                    image: true,
                    isFasting: true,
                    directAddOns: true,
                    modifierGroups: {
                      include: {
                     options: true
                       
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    return <TableGridClient tables={tables} />;
  } catch (error) {
    console.error("Error fetching tables data:", error);
    return <TableGridClient tables={[]} />;
  }
}
