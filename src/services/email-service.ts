import nodemailer from 'nodemailer';

export type EmailDeliveryMode = 'resend' | 'smtp' | 'unconfigured';

export interface OtpEmailResult {
  delivered: boolean;
  mode: EmailDeliveryMode;
  error?: string;
}

export function isEmailDeliveryConfigured(): boolean {
  const hasResend = Boolean((process.env.RESEND_API_KEY || '').trim());
  const hasSmtp = Boolean(
    (process.env.SMTP_HOST || '').trim() &&
      (process.env.SMTP_USER || '').trim() &&
      (process.env.SMTP_PASS || '').trim()
  );
  return hasResend || hasSmtp;
}

function buildVerificationEmailHtml(params: {
  recipientName: string;
  code: string;
  ttlMinutes: number;
}): { subject: string; text: string; html: string } {
  const safeName = params.recipientName || 'Candidate';
  const subject = `${params.code} is your CareerMatch AI verification code`;

  const text = [
    `Hello ${safeName},`,
    '',
    `Welcome to CareerMatch AI (Created by Jobaer)!`,
    `Your 6-digit email verification code is: ${params.code}`,
    '',
    `This code expires in ${params.ttlMinutes} minutes.`,
    `If you did not create a CareerMatch AI account, you can safely ignore this email.`,
  ].join('\n');

  const html = `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background-color:#070D19;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#F8FAFC;">
    <div style="max-width:520px;margin:0 auto;background-color:#0D1526;border:1px solid #1E293B;border-radius:16px;overflow:hidden;">
      <div style="height:4px;background:linear-gradient(90deg,#38BDF8,#2563EB,#10B981);"></div>
      <div style="padding:28px 28px 24px;">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#10B981;">
          CareerMatch AI • Created by Jobaer
        </p>
        <h1 style="margin:10px 0 8px;font-size:22px;font-weight:800;color:#FFFFFF;">
          Verify your email address
        </h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#CBD5E1;">
          Hello <strong>${safeName.replace(/[<>&"]/g, '')}</strong>, enter the 6-digit verification code below to activate your free CareerMatch AI workspace:
        </p>
        <div style="margin:20px 0;padding:18px;background-color:#111C33;border:1px solid #2563EB;border-radius:12px;text-align:center;">
          <span style="font-family:'JetBrains Mono',Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:0.32em;color:#38BDF8;">
            ${params.code}
          </span>
        </div>
        <p style="margin:0 0 12px;font-size:12px;color:#94A3B8;">
          This code is valid for <strong>${params.ttlMinutes} minutes</strong>. Never share this code with anyone.
        </p>
        <p style="margin:16px 0 0;padding-top:16px;border-top:1px solid #1E293B;font-size:11px;color:#64748B;">
          It's fully free — Just Sign up and Enjoy the professional Resume analysis!
        </p>
      </div>
    </div>
  </body>
</html>`.trim();

  return { subject, text, html };
}

export async function sendEmailVerificationOtp(params: {
  toEmail: string;
  recipientName: string;
  code: string;
  ttlMinutes?: number;
}): Promise<OtpEmailResult> {
  const ttlMinutes = params.ttlMinutes ?? 15;
  const { subject, text, html } = buildVerificationEmailHtml({
    recipientName: params.recipientName,
    code: params.code,
    ttlMinutes,
  });

  const smtpUser = (process.env.SMTP_USER || '').trim();
  const fromAddress =
    (process.env.EMAIL_FROM || process.env.SMTP_FROM || '').trim() ||
    (smtpUser ? `CareerMatch AI <${smtpUser}>` : 'CareerMatch AI <noreply@jobaeralam.com>');

  // 1. Resend HTTP API (ideal for Azure Static Web Apps / serverless functions)
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.toEmail],
          subject,
          html,
          text,
        }),
      });
      if (res.ok) {
        return { delivered: true, mode: 'resend' };
      }
      const errBody = await res.text().catch(() => '');
      console.error('Resend API email delivery failed:', res.status, errBody);
      return {
        delivered: false,
        mode: 'resend',
        error: 'Email provider rejected the verification message. Check EMAIL_FROM / RESEND_API_KEY in Azure Environment variables.',
      };
    } catch (err) {
      console.error('Resend API transport error:', err);
      return {
        delivered: false,
        mode: 'resend',
        error: 'Could not reach Resend email service. Please try again shortly.',
      };
    }
  }

  // 2. Standard SMTP via Nodemailer (Gmail App Password, Spaceship Mail, SendGrid, SES, etc.)
  const smtpHost = (process.env.SMTP_HOST || '').trim();
  const smtpPass = (process.env.SMTP_PASS || '').trim();

  if (smtpHost && smtpUser && smtpPass) {
    try {
      const port = Number(process.env.SMTP_PORT || '587');
      const secure = process.env.SMTP_SECURE === 'true' || port === 465;

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure,
        auth: {
          user: smtpUser,
          pass: smtpPass.replace(/\s+/g, '') && smtpHost.includes('gmail')
            ? smtpPass.replace(/\s+/g, '')
            : smtpPass,
        },
      });

      await transporter.sendMail({
        from: fromAddress,
        to: params.toEmail,
        subject,
        text,
        html,
      });

      return { delivered: true, mode: 'smtp' };
    } catch (err) {
      console.error('SMTP email send failed:', err);
      return {
        delivered: false,
        mode: 'smtp',
        error: 'Failed to send verification email via SMTP. Check SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in Azure Environment variables.',
      };
    }
  }

  // Never leak the 6-digit OTP code in API responses or on screen!
  return {
    delivered: false,
    mode: 'unconfigured',
    error:
      'Email verification service is not configured yet on the server. Please configure SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) or RESEND_API_KEY in Azure Environment variables.',
  };
}
