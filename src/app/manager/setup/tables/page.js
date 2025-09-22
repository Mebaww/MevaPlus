import React from 'react'
import prisma from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/authOptions'
import AdminTableGrid from '@/components/owner/tables/AdminTableGrid';

const AdminTables = async () => {
  const session = await getServerSession(authOptions)
  const getTables = await prisma.table.findMany({
    where: {restaurantId: session.user.restaurantId, isDeleted: false}
  })
 return (
   <div>
    <AdminTableGrid tables={getTables}  />
   </div>
  );
};


export default AdminTables;