

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import React from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, XCircle } from "lucide-react";

const Cashier = async () => {
  const session = await getServerSession(authOptions);
  const businessId = session?.user?.businessId;

  const pendingOrders = await prisma.order.findMany({
    where: {
      businessId,
      status: "pending",
    },
    include: {
      items: {
        include: {
          dish: true,
          addOns: true,
          modifierSelections: {
            include: {
              modifierOption: true,
              modifierGroup: true,
            },
          },
        },
      },
      table: true,
      user: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-6 text-[#03513e]">Cashier Panel</h1>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          {pendingOrders.length === 0 ? (
            <p className="text-muted-foreground">No pending orders.</p>
          ) : (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 max-h-[calc(100vh-200px)] overflow-y-auto pr-2">
              {pendingOrders.map((order) => (
                <Card key={order.id} className="border border-gray-200 shadow-sm">
                  <CardHeader>
                    <CardTitle className="flex justify-between items-center text-base">
                      <span className="font-semibold text-[#0f0f0f]">Order #{order.id}</span>
                      <Badge variant="outline" className="capitalize">{order.type}</Badge>
                    </CardTitle>
                  </CardHeader>

                  <CardContent>
                    <ul className="space-y-3">
                      {order.items.map((item, index) => (
                        <li key={index} className="text-sm">
                          <div className="flex justify-between font-medium text-[#0f0f0f]">
                            <span>
                              <span className="font-bold">{item.quantity}x</span> {item.dish.name}
                            </span>
                            <span>{item.price * item.quantity} Birr</span>
                          </div>

                          {/* Modifiers */}
                          {item.modifierSelections.length > 0 && (
                            <div className="text-xs text-muted-foreground ml-2 mt-1">
                              <span className="font-medium text-gray-500">Modifiers:</span>{" "}
                              {item.modifierSelections
                                .map(ms => `${ms.modifierGroup.name}: ${ms.modifierOption.name}`)
                                .join(", ")}
                            </div>
                          )}

                          {/* Add-ons */}
                          {item.addOns.length > 0 && (
                            <div className="text-xs text-muted-foreground ml-2 mt-1">
                              <span className="font-medium text-gray-500">Add-ons:</span>{" "}
                              {item.addOns
                                .map(addOn => `${addOn.name} (${addOn.quantity})`)
                                .join(", ")}
                            </div>
                          )}

                          {/* Notes */}
                          {item.note && (
                            <div className="text-xs italic text-gray-500 ml-2 mt-1">
                              Note: {item.note}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>

                    {order.table && (
                      <p className="mt-4 text-sm">
                        <span className="font-bold text-[#03513e]">Table:</span>{" "}
                        {order.table.name}
                      </p>
                    )}
                  </CardContent>

                  <CardFooter className="flex justify-between items-center mt-2">
                    <span className="font-bold text-[#03513e] text-base">
                      Total: {order.total} Birr
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="text-red-600 border-red-600 hover:bg-red-50"
                      >
                        <XCircle className="w-4 h-4 mr-2" /> Reject
                      </Button>
                      <Button
                        className="bg-[#03513e] hover:bg-[#024233] text-white"
                      >
                        <CheckCircle2 className="w-4 h-4 mr-2" /> Approve & Print
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="approved">
          <p className="text-muted-foreground">Approved orders will appear here.</p>
        </TabsContent>

        <TabsContent value="rejected">
          <p className="text-muted-foreground">Rejected orders will appear here.</p>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Cashier;
