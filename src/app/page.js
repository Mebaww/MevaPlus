import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    // Not logged in, send to login page or show landing page here
    redirect("/login");
  }

  // Redirect based on user role
  const role = session.user.role;

  switch (role) {
    case "waiter":
      redirect("/dashboard/waiter");
    case "owner":
      redirect("/dashboard/owner");
    case "kitchen":
      redirect("/dashboard/kitchen");
    case "platform":
      redirect("/dashboard/platform");
      case "manager":
        redirect("/dashboard/manager")
    default:
      redirect("/login"); // fallback for unknown roles
  }
}
