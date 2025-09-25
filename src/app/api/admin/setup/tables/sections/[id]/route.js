import prisma from "@/lib/prisma";

export async function PATCH(req, { params }) {
  const { id } = params;

  try {
    const body = await req.json();
    const { name, tableIds } = body;

    // Update section
    const section = await prisma.section.update({
      where: { id: parseInt(id) },
      data: {
        name,
        tables: {
          // First disconnect tables that are no longer selected
          set: tableIds?.map(id => ({ id })) || [],
        },
      },
      include: { tables: true },
    });

    return new Response(JSON.stringify({ success: true, section }), { status: 200 });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ success: false, error: err.message }), { status: 500 });
  }
}


export async function DELETE(req, { params }) {
  const { id } = params;

  try {
    // Soft delete
    const section = await prisma.section.update({
      where: { id: parseInt(id) },
      data: { isDeleted: true, deletedAt: new Date() },
    });

    return new Response(JSON.stringify({ success: true, section }), { status: 200 });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ success: false, error: err.message }), { status: 500 });
  }
}
