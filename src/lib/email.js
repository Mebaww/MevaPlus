import { Resend } from "resend";

let resendClient = null;

function getResendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("Missing RESEND_API_KEY environment variable");
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

export async function sendEmail({ to, subject, html, react }) {
  try {
    const resend = getResendClient();
    const from = process.env.EMAIL_FROM || "no-reply@mevaplus.com";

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
