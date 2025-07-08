import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendEmail({ to, subject, html, react }) {
  try {

    if (react) {
      await resend.emails.send({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        react: react, // Pass the React element directly
      });
    } else if (html) {
      // Fallback for plain HTML if 'react' is not provided
      await resend.emails.send({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html: html, // Pass the HTML string
      });
    } else {
      throw new Error("Email content (html or react) must be provided.");
    }
  } catch (err) {
    console.error("Email send failed:", err);
    throw err;
  }
}
