import LoginForm from '@/components/auth/LoginForm/LoginForm';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/lib/authOptions';
import { redirect } from 'next/navigation';

const LoginPage = async () => {
     
  const session = await getServerSession(authOptions)
  
  if(session){
  redirect("/")
  }

  return <LoginForm />
};

export default LoginPage;
