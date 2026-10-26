"use client";

import { Skeleton } from "@/components/ui/skeleton";

export default function CashierSkeleton() {
  return (
    <div className="p-6 w-full">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <Skeleton className="h-8 w-40 rounded-xl" />
        <div className="flex gap-4 items-center">
          <Skeleton className="h-5 w-5 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-xl" />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-4 mb-6">
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
        <Skeleton className="h-10 w-28 rounded-lg" />
      </div>

      {/* Cards Grid */}
      <div className="grid gap-5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="border bg-ring/5 rounded-2xl shadow-sm p-4 space-y-4"
          >
            {/* Order header */}
            <div className="flex justify-between items-center">
              <Skeleton className="h-5 w-28 rounded-md" />
              <Skeleton className="h-5 w-16 rounded-md" />
            </div>

            {/* Items */}
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, j) => (
                <div
                  key={j}
                  className="flex justify-between items-center"
                >
                  <Skeleton className="h-4 w-32 rounded-md" />
                  <Skeleton className="h-4 w-10 rounded-md" />
                </div>
              ))}
            </div>

            {/* Table/User */}
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-4 w-40 rounded-md" />

            {/* Footer */}
            <div className="flex justify-between items-center mt-3">
              <Skeleton className="h-6 w-24 rounded-md" />
              <div className="flex gap-2">
                <Skeleton className="h-8 w-20 rounded-md" />
                <Skeleton className="h-8 w-24 rounded-md" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
