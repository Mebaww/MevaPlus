import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

export async function PATCH(req, { params }) {
  const session = await getServerSession(authOptions);
  const allowedRoles = ["cashier", "owner", "manager"];

  if (!session || !allowedRoles.includes(session?.user?.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const visitId = parseInt(params.id, 10);
    
    if (!visitId || isNaN(visitId)) {
      return NextResponse.json(
        { error: "Missing or invalid visitId" },
        { status: 400 }
      );
    }

    const { paymentType } = await req.json();

    const validPaymentTypes = ["cash", "card", "mobile_money", "other"];
    if (!paymentType || !validPaymentTypes.includes(paymentType)) {
      return NextResponse.json(
        { error: "Invalid or missing payment type" },
        { status: 400 }
      );
    }

    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: { 
        orders: {
          where: { 
            status: { not: "cancelled" } // Only include non-cancelled orders
          },
          include: {
            items: {
              where: { isVoided: false },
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
            },
            user: {
              select: {
                id: true,
                name: true,
                role: true
              }
            }
          }
        },
        table: true
      },
    });
    
    if (!visit) {
      return NextResponse.json(
        { error: "Visit not found" },
        { status: 404 }
      );
    }

    // Check if visit is already paid
    if (visit.status === "paid") {
      return NextResponse.json(
        { error: "Visit is already paid" },
        { status: 400 }
      );
    }

    // Check if visit is closed
    if (visit.status === "closed") {
      return NextResponse.json(
        { error: "Visit is already closed" },
        { status: 400 }
      );
    }

    // Compute the total from non-cancelled orders only 
    const totalAmount = visit.orders.reduce(
      (sum, order) => sum + order.total,
      0
    );

    // Update visit and create transaction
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
          where: {
            status: { not: "cancelled" } // Only return non-cancelled orders
          },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                role: true
              }
            },
            items: {
              where: { isVoided: false },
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
      { 
        success: true, 
        visit: updatedVisit 
      },
      { status: 200 }
    );

  } catch (error) {
    console.error("Failed to approve visit:", error);
    
    // Handle specific Prisma errors
    if (error.code === 'P2025') {
      return NextResponse.json(
        { error: "Visit not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}