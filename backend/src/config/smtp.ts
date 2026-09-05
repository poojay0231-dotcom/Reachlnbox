import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";

let transporter: Transporter;

export async function createTransporter(): Promise<Transporter> {
  if (transporter) return transporter;

  const testAccount = await nodemailer.createTestAccount();
  console.log("Ethereal Email account created:");
  console.log("  User:", testAccount.user);
  console.log("  Pass:", testAccount.pass);

  transporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });

  return transporter;
}

export async function sendEmail(
  to: string,
  subject: string,
  htmlBody: string,
  senderName?: string
): Promise<{ messageId: string; previewUrl: string | false }> {
  const transport = await createTransporter();

  const info = await transport.sendMail({
    from: `"${senderName || "ReachInbox Scheduler"}" <scheduler@ethereal.email>`,
    to,
    subject,
    html: htmlBody,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  console.log(`Email sent to ${to}: ${info.messageId}`);
  if (previewUrl) {
    console.log(`  Preview URL: ${previewUrl}`);
  }

  return { messageId: info.messageId, previewUrl };
}
