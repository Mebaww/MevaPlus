import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const visitId = parseInt(params.id, 10);
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return new Response("Unauthorized", { status: 403 });
  }

  if (!visitId || isNaN(visitId)) {
    return new Response("Missing or invalid visitId", { status: 400 });
  }

  try {
    const { paymentType } = await req.json();

    if (
      !paymentType ||
      !["cash", "card", "mobile_money", "other"].includes(paymentType)
    ) {
      return new Response("Invalid or missing payment type", { status: 400 });
    }

    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: { 
        orders: {
          include: {
            items: { //  Include items relation
              include: {
                dish: { //  Include dish relation for add-ons
                  include: {
                    addOns: { //  Include available add-ons
                      include: {
                        addOn: true
                      }
                    }
                  }
                },
                addOns: true, //  Include selected add-ons
                modifierSelections: { //  Include modifier selections
                  include: {
                    modifierOption: true
                  }
                }
              }
            }
          }
        } 
      },
    });
    
    if (!visit) {
      return new Response("Visit not found", { status: 404 });
    }

    // Compute the total from orders
    const totalAmount = visit.orders.reduce(
      (sum, order) => sum + order.total,
      0
    );

    // Update visit and create related transaction in one go
    const updatedVisit = await prisma.visit.update({
      where: { id: visitId },
      data: {
        status: "paid",
        paidAt: new Date(),
        transactions: {
          create: {
            restaurantId: visit.restaurantId,
            amount: totalAmount,
            paymentType,
          },
        },
      },

      include: {
        table: {
          select: {
            id: true,
            name: true,
            status: true,
          }
        },
        orders: {
          include: {
           
            user: {
              select: {
                id: true,
                name: true,
                role: true
              }
            },
            items: { 
              include: {
                dish: {
                  include: {
                    addOns: {
                      include: {
                        addOn: true
                      }
                    }
                  }
                },
                addOns: true,
                modifierSelections: {
                  include: {
                    modifierOption: true
                  }
                }
              }
            }
          }
        },
        transactions: true,

      },
    });

    return NextResponse.json(
      { success: true, visit: updatedVisit },
      { status: 200 }
    );
  } catch (error) {
    console.error("Failed to approve visit", error);
    return NextResponse.json(
      { success: false, error: "Failed to approve visit" },
      { status: 500 }
    );
  }
}