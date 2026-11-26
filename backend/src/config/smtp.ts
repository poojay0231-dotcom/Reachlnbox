import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { config } from "./index";

let transporter: Transporter;
let usingEthereal = false;

export function isUsingEthereal(): boolean {
  return usingEthereal;
}

export async function createTransporter(): Promise<Transporter> {
  if (transporter) return transporter;

  if (config.smtp.host) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user
        ? {
            user: config.smtp.user,
            pass: config.smtp.pass,
          }
        : undefined,
    });
    console.log(`SMTP transporter configured for host: ${config.smtp.host}`);
    return transporter;
  }

  usingEthereal = true;
  const testAccount = await nodemailer.createTestAccount();
  console.log("Ethereal Email account created (SMTP_HOST not set):");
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
  senderName?: string,
  senderEmail?: string
): Promise<{ messageId: string; previewUrl: string | false }> {
  const transport = await createTransporter();

  const info = await transport.sendMail({
    from: `"${senderName || config.smtp.fromName || "ReachInbox Scheduler"}" <${senderEmail || config.smtp.fromEmail || "scheduler@ethereal.email"}>`,
    to,
    subject,
    html: htmlBody,
  });

  const previewUrl = usingEthereal ? nodemailer.getTestMessageUrl(info) : false;
  console.log(`Email sent to ${to}: ${info.messageId}`);
  if (previewUrl) {
    console.log(`  Preview URL: ${previewUrl}`);
  }

  return { messageId: info.messageId, previewUrl };
}
