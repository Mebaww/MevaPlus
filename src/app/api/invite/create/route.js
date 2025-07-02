import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";


export async function POST(req){

    const session = await getServerSession(authOptions)

    if (!session?.user || session.user.role !== "owner"){
        return NextResponse.json({error: "Unauthorized"}, {status: 401})
    }

    const {email, role} = await req.json()

    if(!["waiter", "kitchen", "manager"].includes(role)){

        return NextResponse.json({error: "Invalid role"}, {status: 400})
    }

    const businessId = session.user.businessId;

    if(!businessId){
        return NextResponse.json({error: "Missing Business Id"}, {status: 400})
    }

    try{
        const existingUser = await prisma.user.findUnique({
            where: {email}
        })

        if(existingUser){
            return NextResponse.json({error: "User already exists"}, {status: 409})
        }

        const invite = await prisma.invite.create({
            data: {
                email,
                role,
                businessId
            }
        })

        return NextResponse.json({sucess: true, invite}, {status: 201})

    }catch(err){
        console.error(err)
        return NextResponse.json({error: "Server error"}, {status: 500})
    }
}
