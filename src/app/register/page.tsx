import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";
import Link from "next/link";
import RegisterForm from "@/components/auth/RegisterForm/RegisterForm";
import { DEMO_MODE } from "@/lib/demo";

const RegisterPage = async () => {
  const session = await getServerSession(authOptions as AuthOptions);
  if (session) {
    redirect("/");
  }

  if (DEMO_MODE) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="bg-card border rounded-2xl shadow-2xl w-full max-w-md px-8 py-8 text-center space-y-4">
          <h2 className="text-2xl font-bold text-popover-foreground">
            Sign-up is disabled
          </h2>
          <p className="text-muted-foreground">
            This is a shared demo workspace, so new accounts cannot be created
            here. Use the demo account on the login page to explore MevaPlus.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Go to the live demo
          </Link>
        </div>
      </div>
    );
  }

  return <RegisterForm />;
};

export default RegisterPage;
