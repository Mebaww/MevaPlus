import React from 'react'
import prisma from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/authOptions'
import AdminTableGrid from '@/components/owner/tables/AdminTableGrid';

const Tables = async () => {
  const session = await getServerSession(authOptions)
  const getTables = await prisma.table.findMany({
    where: {restaurantId: session.user.restaurantId, isDeleted: false},
    include: {
      section: {
        where: { isDeleted: false, restaurantId: session.user.restaurantId },
        select: {
          id: true,
          name: true,
          color: true,
        },

      }
    },
    orderBy: { id: 'asc' },
  
  })
 return (
   <div>
    <AdminTableGrid tables={getTables}  />
   </div>
  );
};


export default Tables