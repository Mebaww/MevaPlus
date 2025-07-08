import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";

import { addFoodSchema } from "@/lib/schema/forms";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function POST(req) {
  const session = await getServerSession(authOptions);


  if (!session || !session.user) {
    return new Response("Unauthorized", { status: 401 });
  }


  if (session.user.role !== 'owner') {

    return new Response("Forbidden: Only owners can add dishes.", { status: 403 });
  }

  try {
    const body = await req.json();

    const parsed = addFoodSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Validation Failed" }, { status: 400 });
    }

    const data = parsed.data;

    const newFood = await prisma.dish.create({
      data: {
        name: parsed.data.name,
        price: parsed.data.price,
        description: parsed.data.description,
        categoryId: parseInt(parsed.data.categoryId),
        isFasting: parsed.data.isFasting,
        available: parsed.data.isAvailable,
        image: parsed.data.imageUrl || "",
      },
    });

    return NextResponse.json({ success: true, food: newFood }, { status: 200 }); // Changed status to 200 OK
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}