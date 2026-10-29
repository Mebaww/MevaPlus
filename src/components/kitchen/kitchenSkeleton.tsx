"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export default function KitchenSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4">
      {["Confirmed Orders", "Preparing Orders", "Ready Orders"].map((_title, i) => (
        <Card key={i} className="h-[calc(100vh-100px)] flex flex-col">
          {/* Card Header */}
          <CardHeader>
            <CardTitle>
              <Skeleton className="h-6 w-32 rounded-xl" />
            </CardTitle>
          </CardHeader>

          {/* Card Content */}
          <CardContent className="space-y-4 overflow-y-auto">
            {Array.from({ length: 3 }).map((_, j) => (
              <div
                key={j}
                className="border bg-muted/20 rounded-xl p-4 space-y-3"
              >
                {/* Order header */}
                <div className="flex justify-between items-center">
                  <Skeleton className="h-5 w-24 rounded-xl" />
                  <Skeleton className="h-5 w-16 rounded-xl" />
                </div>

                {/* Items */}
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-28 rounded-xl" />
                    <Skeleton className="h-4 w-12 rounded-xl" />
                  </div>
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-32 rounded-xl" />
                    <Skeleton className="h-4 w-10 rounded-xl" />
                  </div>
                </div>

                {/* Footer */}
                <div className="flex justify-between items-center pt-2">
                  <Skeleton className="h-5 w-20 rounded-xl" />
                  <Skeleton className="h-5 w-16 rounded-xl" />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
