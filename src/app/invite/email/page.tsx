import InviteEmployeeEmail from "@/components/email/InviteEmployeeEmail";

const page = () => {
  return (
    <InviteEmployeeEmail
      email="employee@example.com"
      role="waiter"
      restaurantName="MevaPlus"
      inviteLink="http://localhost:3000/invite/register?token=preview"
    />
  );
};

export default page;
