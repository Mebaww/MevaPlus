import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";
import LandingPage from "@/components/landing/LandingPage";
import { DEMO_MODE } from "@/lib/demo";

export default async function HomePage() {
  const session = await getServerSession(authOptions as AuthOptions);

  if (!session) {
    if (DEMO_MODE) {
      return <LandingPage />;
    }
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
