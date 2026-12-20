import nodemailer from 'nodemailer';
import { env } from '../config/environment';
import { logger } from './logger';

export interface EmailSendResult {
  sent: boolean;
  provider: 'smtp' | 'none';
  message: string;
}

export async function sendEmail(options: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<EmailSendResult> {
  if (!env.emailConfigured) {
    logger.warn('SMTP email provider is not configured; email delivery skipped', {
      subject: options.subject,
    });
    return {
      sent: false,
      provider: 'none',
      message: 'Email provider is not configured in this environment.',
    };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  return {
    sent: true,
    provider: 'smtp',
    message: 'Email sent via SMTP provider.',
  };
}
