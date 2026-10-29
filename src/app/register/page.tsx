import { getServerSession, type AuthOptions } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import { redirect } from "next/navigation";
import RegisterForm from "@/components/auth/RegisterForm/RegisterForm";

const RegisterPage = async () => {
  const session = await getServerSession(authOptions as AuthOptions);
  if (session) {
    redirect("/");
  }
  return <RegisterForm />;
};

export default RegisterPage;
