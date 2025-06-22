import RegisterForm from "@/components/auth/RegisterForm/RegisterForm"
import { getServerSession } from "next-auth"
import { authOptions } from "../../lib/authOptions"
import { redirect } from "next/navigation"
const RegisterPage = async () => {
  
  const session = await getServerSession(authOptions)
  if(session){
    redirect("/")
  }
  return <RegisterForm/>
}

export default RegisterPage