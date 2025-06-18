import prisma from "@/app/lib/prisma";
import bcrypt from "bcrypt";

export async function POST(req) {
  try {
    const body = await req.json();
    const { name, email, password, phone, business_name, phone1, phone2 } = body;

    if (!email || !name || !password || !phone || !business_name || !phone1) {
      return new Response(JSON.stringify({ message: "Missing Fields" }), {
        status: "400",
     
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return new Response(JSON.stringify({ message: "Email already exists" }), {
        status: 409,
      });
    }
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name,
          email,
          password: hashedPassword,
          phone,
          role: "owner",
        },
      });

      const business = await tx.business.create({
        data: {
          business_name,
          phone1,
          phone2,
          owner: {
            connect: { id: newUser.id },
          },
        },
      });

      const updatedUser = await tx.user.update({
        where: {id: newUser.id},
        data: {
            businessId: business.id
        }
      })
      return {user: updatedUser, business}
    });

    return new Response(JSON.stringify({
        message: "User Registered",
        user : {
            id: result.user.id,
            name: result.user.name,
            email: result.user.email,
            phone: result.user.phone,
            role: result.user.role,
            businessId: result.business.id
        },
        business: result.business
    }),
    {
        status: 201,
        headers: {"Content-Type" : "application/json"}
    }
)
  } catch (err) {
    console.error(err)
    return new Response("Server Error", {status: 500})
  }
}
