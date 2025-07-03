import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || '';

export function InviteEmployeeEmail({
  email,
  role,
  restaurantName,
  inviteLink,
  logoUrl = `${baseUrl}/logo.png`,
}) {
  const previewText = `You’ve been invited to join ${restaurantName} on MevaPlus`;

  return (
    <Html>
      <Head />
      <Tailwind>
        <Body className="bg-white font-sans px-2 my-auto mx-auto">
          <Preview>{previewText}</Preview>
          <Container className="border border-[#eaeaea] rounded max-w-[465px] mx-auto p-6 my-10">
            <Section className="text-center">
              <Img
                src={logoUrl}
                width="60"
                height="60"
                alt="Restaurant Logo"
                className="mx-auto"
              />
              <Heading className="text-[20px] mt-4 text-black">
                Welcome to <strong>{restaurantName}</strong> on MevaPlus!
              </Heading>
            </Section>

            <Text className="text-[14px] text-black leading-[24px]">
              You’ve been invited to join <strong>{restaurantName}</strong> as a{' '}
              <strong>{role}</strong>.
            </Text>

            <Section className="text-center my-6">
              <Button
                className="bg-[#03513e] text-white cursor-pointer text-[14px] py-3 px-5 rounded font-semibold"
                href={inviteLink}
              >
                Accept Invitation
              </Button>
            </Section>

            <Text className="text-[14px] text-black leading-[24px]">
              Or copy and paste this URL into your browser:
              <br />
              <Link
                href={inviteLink}
                className="text-blue-600 break-words"
              >
                {inviteLink}
              </Link>
            </Text>

            <Hr className="my-6 border border-[#eaeaea]" />

            <Text className="text-[12px] text-[#666] leading-[20px]">
              This invitation was intended for{' '}
              <span className="text-black">{email}</span> from IP{' '} 
              If you didn’t expect this, you can ignore this email.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}

export default InviteEmployeeEmail;
