import prisma from "@/lib/prisma";

export async function POST(req) {
  try {
    const body = await req.json();
    const { name, restaurantId, tableIds } = body;

    if (!name || !restaurantId) {
      return new Response(JSON.stringify({ success: false, error: "Name and restaurantId are required" }), { status: 400 });
    }

    // Create section
    const section = await prisma.section.create({
      data: {
        name,
        restaurantId,
        tables: {
          connect: tableIds?.map(id => ({ id })) || [],
        },
      },
      include: { tables: true },
    });

    return new Response(JSON.stringify({ success: true, section }), { status: 201 });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ success: false, error: err.message }), { status: 500 });
  }
}
