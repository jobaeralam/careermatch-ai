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
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Verify Your CareerMatch AI Email</title>
  </head>
  <body style="margin:0;padding:0;background-color:#070d19;font-family:'Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
      Your CareerMatch AI 6-digit verification code is ${params.code}. Valid for ${params.ttlMinutes} minutes.
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#070d19;padding:36px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#0d1526;border:1px solid #1e293b;border-radius:18px;overflow:hidden;">
            <tr>
              <td style="height:4px;background:linear-gradient(90deg,#38bdf8 0%,#2563eb 55%,#10b981 100%);font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:28px 32px 12px 32px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="left" valign="middle">
                      <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.35);font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#6ee7b7;">
                        100% Free Forever
                      </span>
                    </td>
                    <td align="right" valign="middle">
                      <span style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#38bdf8;">
                        Created by Jobaer
                      </span>
                    </td>
                  </tr>
                </table>
                <h1 style="margin:18px 0 4px 0;font-size:24px;font-weight:800;letter-spacing:-0.02em;color:#ffffff;">
                  CareerMatch <span style="color:#38bdf8;">AI</span>
                </h1>
                <p style="margin:0;font-size:12px;color:#94a3b8;">Your Experience. Your Potential. Your Perfect Resume.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 32px;"><div style="height:1px;background-color:#1e293b;"></div></td>
            </tr>
            <tr>
              <td style="padding:16px 32px 28px 32px;">
                <h2 style="margin:0 0 10px 0;font-size:20px;font-weight:800;color:#f8fafc;">Verify your email address</h2>
                <p style="margin:0 0 22px 0;font-size:14px;line-height:1.65;color:#cbd5e1;">
                  Hello <strong style="color:#ffffff;">${safeName.replace(/[<>&"]/g, '')}</strong>,<br />
                  Thank you for signing up for <strong>CareerMatch AI</strong>! Enter the 6-digit verification code below to activate your private workspace:
                </p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#111c33;border:1px solid #2563eb;border-radius:14px;margin:0 0 22px 0;">
                  <tr>
                    <td align="center" style="padding:22px 16px;">
                      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#94a3b8;margin-bottom:8px;">
                        Your 6-Digit Verification Code
                      </div>
                      <div style="font-family:'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace;font-size:36px;font-weight:800;letter-spacing:0.32em;color:#38bdf8;padding-left:0.32em;">
                        ${params.code}
                      </div>
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="center" style="padding-bottom:22px;">
                      <a href="https://careermatch.jobaeralam.com/verify-email" target="_blank" style="display:inline-block;padding:12px 26px;border-radius:12px;background:linear-gradient(90deg,#2563eb 0%,#0284c7 100%);background-color:#2563eb;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;">
                        Open Verification Page &rarr;
                      </a>
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#09101f;border:1px solid #1e293b;border-radius:12px;">
                  <tr>
                    <td style="padding:14px 16px;font-size:12px;line-height:1.55;color:#94a3b8;">
                      <strong style="color:#e2e8f0;">Security Notice:</strong> This verification code expires in <strong style="color:#38bdf8;">${params.ttlMinutes} minutes</strong>. Never share this code with anyone. If you did not request an account on CareerMatch AI, you can safely ignore this email.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="background-color:#09101f;border-top:1px solid #1e293b;padding:18px 32px;text-align:center;">
                <p style="margin:0 0 6px 0;font-size:12px;font-weight:700;color:#6ee7b7;">
                  It&rsquo;s fully free &mdash; Just Sign up and Enjoy the professional Resume analysis!
                </p>
                <p style="margin:0;font-size:11px;color:#64748b;">
                  &copy; 2026 CareerMatch AI &bull; Created by <a href="https://www.jobaeralam.com" target="_blank" style="color:#38bdf8;text-decoration:none;font-weight:600;">S M Jobaer Alam</a> &bull; <a href="https://careermatch.jobaeralam.com" target="_blank" style="color:#94a3b8;text-decoration:none;">careermatch.jobaeralam.com</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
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

  // 1. Resend HTTP API (supports optional RESEND_TEMPLATE_ID or inline branded HTML)
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const resendTemplateId = (process.env.RESEND_TEMPLATE_ID || '').trim();
  if (resendKey) {
    try {
      const payload = resendTemplateId
        ? {
            from: fromAddress,
            to: [params.toEmail],
            subject,
            template: {
              id: resendTemplateId,
              variables: {
                NAME: params.recipientName || 'Candidate',
                CODE: params.code,
                TTL_MINUTES: String(ttlMinutes),
              },
            },
          }
        : {
            from: fromAddress,
            to: [params.toEmail],
            subject,
            html,
            text,
          };

      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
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
