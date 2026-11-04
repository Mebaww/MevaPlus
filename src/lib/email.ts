import { Resend } from "resend";
import type { ReactElement } from "react";

let resendClient: Resend | null = null;

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("Missing RESEND_API_KEY environment variable");
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html?: string;
  react?: ReactElement;
};

export async function sendEmail({
  to,
  subject,
  html,
  react,
}: SendEmailInput): Promise<void> {
  try {
    const resend = getResendClient();
    const from = process.env.EMAIL_FROM || "MevaPlus <invites@erp.meva.work>";

    if (react) {
      await resend.emails.send({
        from,
        to,
        subject,
        react,
      });
    } else if (html) {
      // Fallback for plain HTML if 'react' is not provided
      await resend.emails.send({
        from,
        to,
        subject,
        html,
      });
    } else {
      throw new Error("Email content (html or react) must be provided.");
    }
  } catch (err) {
    console.error("Email send failed:", err);
    throw err;
  }
}
