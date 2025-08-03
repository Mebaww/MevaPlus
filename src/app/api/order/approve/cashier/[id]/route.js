import prisma from "@/lib/prisma";

export async function PATCH(req, { params }) {
  const id  = parseInt(params.id);

  if (!id) {
    return new Response("Missing orderId", { status: 400 });
  }
  try {
    const order = await prisma.order.update({
      where: { id: id },
      data: { status: "confirmed" },
    });

    return new Response(JSON.stringify(order), { status: 200 });
  } catch (error) {
    console.error("Failed to update order status", error);
    return new Response("Failed to update order", { status: 500 });
  }
}


