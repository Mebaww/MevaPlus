import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm/LoginForm";

export default async function LoginPage() {
  const session = await getServerSession(authOptions as AuthOptions);

  if (session) {
    redirect("/");
  }

  return <LoginForm />;
}
