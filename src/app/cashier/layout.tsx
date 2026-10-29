import PosLayout from "@/components/layouts/PosLayout";

export default function CashierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <PosLayout>{children}</PosLayout>;
}
