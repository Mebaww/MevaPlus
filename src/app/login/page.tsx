import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm/LoginForm";
import { DEMO_MODE } from "@/lib/demo";

type LoginPageProps = {
  searchParams: Promise<{ demo?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getServerSession(authOptions as AuthOptions);

  if (session) {
    redirect("/");
  }

  const { demo } = await searchParams;

  return <LoginForm demoMode={DEMO_MODE} autoDemo={demo === "1"} />;
}
