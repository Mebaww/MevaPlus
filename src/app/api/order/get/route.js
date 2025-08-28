import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";


export async function GET(req) {
   const session = await getServerSession(authOptions)
   const businessId = session?.user?.businessId;

   if(session?.user.role !== "cashier" && session?.user.role !== "owner" && session?.user.role !== "manager" && session?.user.role !== "waiter") {
     return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
   }

   try{
         const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: {
        notIn: ["completed", "cancelled", "on_dine"],
      },
    },
    include: {
      items: {
        include: {
          addOns: {
            include: {
              addOn: true,
            },
          },
        },
      },
      table: {
        select: {
          name: true,
          status: true,
        },
      },
    },
  });
    return new Response(JSON.stringify(orders), { status: 200 });
    } catch(error){
        console.error("Failed to fetch orders", error);
        return new Response("Failed to fetch orders", { status: 500 });
    }
}