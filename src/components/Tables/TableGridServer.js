import prisma from "@/lib/prisma";
import TableGridClient from "./TableGridClient";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";



export default async function TableGrid(){
 const session = await getServerSession(authOptions)
 const bussinessId = session?.user?.businessId
const tables = await prisma.table.findMany({

    where: {businessId: bussinessId},
    orderBy: {id: 'asc'},
    select: {
        id: true,
        name: true,
        seats: true,
        shape: true,
        status: true,
        orderId: true
    }


})
return <TableGridClient tables={tables} />
}