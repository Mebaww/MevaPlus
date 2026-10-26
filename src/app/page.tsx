import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await getServerSession(authOptions as AuthOptions);

  if (!session) {
    redirect("/login");
  }

  const role = session.user.role;

  switch (role) {
    case "waiter":
      redirect("/waiter");
    case "owner":
      redirect("/owner/dashboard");
    case "kitchen":
      redirect("/kitchen");
    case "manager":
      redirect("/manager/dashboard");
    case "cashier":
      redirect("/cashier");
    default:
      redirect("/login");
  }
}
