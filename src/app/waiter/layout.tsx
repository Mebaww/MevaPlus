import PosLayout from "@/components/layouts/PosLayout";
import React from "react";

export default function WaiterLayout({ children }: { children: React.ReactNode }) {
  return <PosLayout>{children}</PosLayout>;
}
