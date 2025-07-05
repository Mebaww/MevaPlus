import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  // Redirect based on user role
  const role = session.user.role;

  switch (role) {
    case "waiter":
      redirect("/waiter");
    case "owner":
      redirect("/owner");
    case "kitchen":
      redirect("/kitchen");
    case "platform":
      redirect("/platform");
      case "manager":
        redirect("/manager")
    default:
      redirect("/login"); // fallback for unknown roles
  }
}
