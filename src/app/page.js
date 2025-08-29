import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const session = await getServerSession(authOptions);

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
    case "platform":
      redirect("/platform");
    case "manager":
      redirect("/manager");
    case "cashier":
      redirect("/cashier");
    default:
      // Redirect authenticated users with an unrecognized role to a default page
      // that is not protected by the middleware
      redirect("/login");
  }
}