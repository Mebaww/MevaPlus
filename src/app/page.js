import React from 'react'
import { getServerSession } from 'next-auth'
import prisma from '@/app/lib/prisma'
import { authOptions } from '@/app/lib/authOptions'
const Home = async () => {
  const sesssion = await getServerSession(authOptions)
  if(!sesssion){
    return <div>Login</div>
  }

  const user = await prisma.user.findUnique({
    where: {email: sesssion.user.email},
    include: {
      business: true,
      ownedBusiness: true
    }
  })
  return (
    <div>
    <h1>Name: {user.name}</h1>
    <h1>Your business: {user.business.business_name}</h1>
    <h1>Email: {user.ownedBusiness.business_name}</h1>
    </div>
  )
}

export default Home