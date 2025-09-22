import nodemailer from "nodemailer";

export const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Modular send mail function
export async function sendMail({ to, subject, text, html }) {
  return transporter.sendMail({
    from: `"Website Contact" <${process.env.SMTP_USER}>`,
    to,
    subject,
    text,
    html,
  });
}
