import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components";

interface InviteEmployeeEmailProps {
  email: string;
  role: string;
  restaurantName: string;
  inviteLink: string;
}

function InviteEmployeeEmail({
  email,
  role,
  restaurantName,
  inviteLink,
}: InviteEmployeeEmailProps) {
  const previewText = `You’ve been invited to join ${restaurantName} on MevaPlus`;

  return (
    <Html>
      <Head />
      <Tailwind>
        <Body className="bg-white font-sans">
          <Preview>{previewText}</Preview>

          <Container className="max-w-[480px] mx-auto p-6">
            {/* Heading */}
            <Heading className="text-[20px] font-semibold text-gray-900 mb-4">
              Invitation to join {restaurantName}
            </Heading>

            {/* Message */}
            <Text className="text-[15px] text-gray-800 leading-[24px] mb-6">
              Hi,
              <br />
              You’ve been invited to join <strong>{restaurantName}</strong> as a{" "}
              <strong>{role}</strong> on MevaPlus.
            </Text>

            {/* CTA Button */}
            <Section className="mb-6">
              <Button
                href={inviteLink}
                className="bg-green-700 text-white text-[15px] py-3 px-6 rounded-md font-medium"
              >
                Accept Invitation
              </Button>
            </Section>

            {/* Fallback Link */}
            <Text className="text-[14px] text-gray-700 leading-[22px] mb-6">
              Or copy and paste this link into your browser: <br />
              <Link href={inviteLink} className="text-blue-600 break-words">
                {inviteLink}
              </Link>
            </Text>

            {/* Footer */}
            <Text className="text-[12px] text-gray-500 leading-[20px]">
              This invitation was sent to <strong>{email}</strong>. If you weren’t
              expecting it, you can ignore this message.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default InviteEmployeeEmail;
