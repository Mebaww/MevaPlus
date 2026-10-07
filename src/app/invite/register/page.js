import prisma from "@/lib/prisma";
import InviteSignupForm from "@/components/email/InviteSignupForm";

export default async function InvitePage({ searchParams }) {
  const resolvedParams = await searchParams;
  const token = resolvedParams?.token;

  if (!token) {
    return <div className="text-red-600 p-4">Invalid invite link.</div>;
  }

  const invite = await prisma.invite.findUnique({
    where: { id: Number(token) },
    include: { restaurant: true },
  });

  const isExpired = !invite || invite.accepted || new Date() > invite.expiresAt

  if(isExpired){
    return <div className="text-red-600 p-4 ">Invalid or expired invitaion</div>
  }


  return (
    <InviteSignupForm
      invite={{
        email: invite.email,
        role: invite.role,
        restaurantName: invite.restaurant?.name,
        restaurantLogo: invite.restaurant?.logo,
      }}
    />
  );
}
