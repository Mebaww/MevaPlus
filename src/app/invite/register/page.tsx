import prisma from "@/lib/prisma";
import InviteSignupForm from "@/components/email/InviteSignupForm";

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token || typeof token !== "string" || token.length < 20 || token.length > 200) {
    return <div className="text-red-600 p-4">Invalid invite link.</div>;
  }

  const invite = await prisma.invite.findUnique({
    where: { token },
    include: { restaurant: { select: { name: true, logo: true } } },
  });

  const isExpired =
    !invite ||
    invite.accepted ||
    !invite.expiresAt ||
    new Date() > invite.expiresAt;

  if (isExpired) {
    return <div className="text-red-600 p-4">Invalid or expired invitation.</div>;
  }

  return (
    <InviteSignupForm
      invite={{
        token: invite.token,
        email: invite.email,
        role: invite.role,
        restaurantName: invite.restaurant?.name,
        restaurantLogo: invite.restaurant?.logo,
      }}
    />
  );
}
