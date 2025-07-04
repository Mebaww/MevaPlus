
import { getServerSession } from "next-auth"
import { authOptions } from "../../lib/authOptions"
import { redirect } from "next/navigation"
import RegisterForm from "@/components/auth/RegisterForm/RegisterForm"


const RegisterPage = async () => {
  
  const session = await getServerSession(authOptions)
  if(session){
    redirect("/")
  }
  return <RegisterForm/>
}

export default RegisterPage