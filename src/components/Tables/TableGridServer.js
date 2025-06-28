import prisma from "@/lib/prisma";
import TableGridClient from "./TableGridClient";


export default async function TableGrid(){

const tables = await prisma.table.findMany()
return <TableGridClient tables={tables} />
}