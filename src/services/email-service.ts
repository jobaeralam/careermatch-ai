import nodemailer from 'nodemailer';

export type EmailDeliveryMode = 'resend' | 'smtp' | 'unconfigured';
export type OtpEmailPurpose = 'EMAIL_VERIFY' | 'PASSWORD_RESET';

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

function buildOtpEmailHtml(params: {
  recipientEmail: string;
  recipientName: string;
  code: string;
  ttlMinutes: number;
  purpose: OtpEmailPurpose;
}): {
  subject: string;
  text: string;
  html: string;
  copyUrl: string;
  verifyUrl: string;
} {
  const safeName = (params.recipientName || 'Candidate').replace(/[<>&"]/g, '');
  const safeEmail = (params.recipientEmail || '').replace(/[<>&"]/g, '');
  const encodedEmail = encodeURIComponent(params.recipientEmail || '');
  const encodedCode = encodeURIComponent(params.code);

  const isReset = params.purpose === 'PASSWORD_RESET';
  const targetRoute = isReset ? 'reset-password' : 'verify-email';
  const copyUrl = `https://careermatch.jobaeralam.com/${targetRoute}?email=${encodedEmail}&code=${encodedCode}&copy=1`;
  const verifyUrl = `https://careermatch.jobaeralam.com/${targetRoute}?email=${encodedEmail}&code=${encodedCode}`;

  const subject = isReset
    ? `Your CareerMatch AI password reset verification code`
    : `Your CareerMatch AI verification code`;

  const heading = isReset ? 'Password reset verification required' : 'Account verification required';
  const introBody = isReset
    ? `Hello <strong>${safeName}</strong>, a password reset was requested for your CareerMatch AI account (<span style="color:#2563eb;font-weight:600;">${safeEmail}</span>). Enter this 6-digit verification code on the password reset page to choose a new password:`
    : `Hello <strong>${safeName}</strong>, a verification request was made for your CareerMatch AI account (<span style="color:#2563eb;font-weight:600;">${safeEmail}</span>). Enter this code on the verification page to continue:`;

  const actionButtonLabel = isReset ? 'Reset Password &rarr;' : 'Verify Instantly &rarr;';
  const reasonBody = isReset
    ? `A "Forgot password?" request was submitted for your account on <a href="https://careermatch.jobaeralam.com" target="_blank" style="color:#2563eb;text-decoration:none;font-weight:600;">careermatch.jobaeralam.com</a>. If you did not request a password reset, your password remains unchanged and you can safely ignore this message.`
    : `A sign-up or sign-in attempt on <a href="https://careermatch.jobaeralam.com" target="_blank" style="color:#2563eb;text-decoration:none;font-weight:600;">careermatch.jobaeralam.com</a> requires 6-digit email verification. If you did not request this code, you can safely ignore this message.`;

  const text = [
    `${subject}: ${params.code}`,
    '',
    `Hello ${safeName},`,
    isReset
      ? `Enter this 6-digit verification code to reset the password for your CareerMatch AI account (${params.recipientEmail}):`
      : `Enter this 6-digit verification code to verify your CareerMatch AI account (${params.recipientEmail}):`,
    '',
    `${params.code}`,
    '',
    `Open directly: ${verifyUrl}`,
    '',
    `This code expires in ${params.ttlMinutes} minutes.`,
    `If you did not request this code, you can safely ignore this email.`,
  ].join('\n');

  const html = `
<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light dark" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
      ${subject} is ${params.code}. Enter this code to continue.
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1f5f9;padding:36px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="540" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;width:100%;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
            <tr>
              <td style="height:6px;background:linear-gradient(90deg,#2563eb 0%,#0284c7 55%,#10b981 100%);background-color:#2563eb;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:28px 36px 8px 36px;">
                <span style="font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#070d19;">
                  CareerMatch <span style="color:#2563eb;">AI</span>
                </span>
                <span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background-color:#ecfdf5;border:1px solid #a7f3d0;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.06em;color:#047857;">
                  Created by Jobaer
                </span>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 36px 28px 36px;">
                <h1 style="margin:0 0 14px 0;font-size:22px;font-weight:800;line-height:1.3;color:#0f172a;">
                  ${heading}
                </h1>
                <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#334155;">
                  ${introBody}
                </p>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;margin:0 0 20px 0;">
                  <tr>
                    <td align="center" style="padding:22px 16px;">
                      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.1em;color:#64748b;margin-bottom:8px;">
                        ${isReset ? 'Password Reset Code' : 'Verification Code'}
                      </div>
                      <div style="font-family:'Courier New',Consolas,'Liberation Mono',monospace;font-size:34px;font-weight:800;letter-spacing:6px;color:#070d19;-webkit-user-select:all;user-select:all;">
                        ${params.code}
                      </div>
                      <div style="margin-top:8px;font-size:11px;color:#64748b;">
                        Tip: Click the code once to highlight all 6 digits, or use Copy code below
                      </div>
                    </td>
                  </tr>
                </table>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
                  <tr>
                    <td align="center">
                      <a href="${copyUrl}" target="_blank" style="display:inline-block;padding:11px 22px;margin:4px;border-radius:999px;background-color:#0369a1;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;">
                        Copy code
                      </a>
                      <a href="${verifyUrl}" target="_blank" style="display:inline-block;padding:11px 22px;margin:4px;border-radius:999px;background:linear-gradient(90deg,#2563eb 0%,#0284c7 100%);background-color:#2563eb;color:#ffffff;font-size:13px;font-weight:700;text-decoration:none;">
                        ${actionButtonLabel}
                      </a>
                    </td>
                  </tr>
                </table>
                <h2 style="margin:0 0 8px 0;font-size:14px;font-weight:700;color:#0f172a;">
                  Verification details
                </h2>
                <ul style="margin:0 0 18px 0;padding-left:18px;font-size:12.5px;line-height:1.65;color:#475569;">
                  <li><strong>Platform:</strong> CareerMatch AI (100% Free Resume &amp; ATS Analyzer)</li>
                  <li><strong>Account:</strong> ${safeEmail}</li>
                  <li><strong>Code validity:</strong> ${params.ttlMinutes} minutes (one-time use)</li>
                </ul>
                <h2 style="margin:0 0 6px 0;font-size:14px;font-weight:700;color:#0f172a;">
                  Why am I receiving this email?
                </h2>
                <p style="margin:0;font-size:12.5px;line-height:1.6;color:#475569;">
                  ${reasonBody}
                </p>
              </td>
            </tr>
          </table>
          <table role="presentation" width="540" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;width:100%;margin-top:18px;">
            <tr>
              <td align="center" style="font-size:11.5px;line-height:1.6;color:#64748b;">
                <div>It&rsquo;s fully free &mdash; Just Sign up and Enjoy the professional Resume analysis!</div>
                <div style="margin-top:4px;">
                  Copyright &copy; 2026 CareerMatch AI &bull; Created by <a href="https://www.jobaeralam.com" target="_blank" style="color:#2563eb;text-decoration:none;font-weight:600;">S M Jobaer Alam</a>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  return { subject, text, html, copyUrl, verifyUrl };
}

async function deliverOtpEmail(params: {
  toEmail: string;
  recipientName: string;
  code: string;
  ttlMinutes?: number;
  purpose: OtpEmailPurpose;
}): Promise<OtpEmailResult> {
  const ttlMinutes = params.ttlMinutes ?? 15;
  const { subject, text, html, copyUrl, verifyUrl } = buildOtpEmailHtml({
    recipientEmail: params.toEmail,
    recipientName: params.recipientName,
    code: params.code,
    ttlMinutes,
    purpose: params.purpose,
  });

  const smtpUser = (process.env.SMTP_USER || '').trim();
  const fromAddress =
    (process.env.EMAIL_FROM || process.env.SMTP_FROM || '').trim() ||
    (smtpUser ? `CareerMatch AI <${smtpUser}>` : 'CareerMatch AI <noreply@jobaeralam.com>');

  // 1. Resend HTTP API
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const resendTemplateId =
    params.purpose === 'PASSWORD_RESET'
      ? (process.env.RESEND_RESET_TEMPLATE_ID || process.env.RESEND_TEMPLATE_ID || '').trim()
      : (process.env.RESEND_TEMPLATE_ID || '').trim();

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
                EMAIL: params.toEmail,
                CODE: params.code,
                TTL_MINUTES: String(ttlMinutes),
                COPY_URL: copyUrl,
                VERIFY_URL: verifyUrl,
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
        error:
          'Email provider rejected the verification message. Check EMAIL_FROM / RESEND_API_KEY in Azure Environment variables.',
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

  // 2. Standard SMTP via Nodemailer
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
          pass:
            smtpPass.replace(/\s+/g, '') && smtpHost.includes('gmail')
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
        error:
          'Failed to send verification email via SMTP. Check SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in Azure Environment variables.',
      };
    }
  }

  return {
    delivered: false,
    mode: 'unconfigured',
    error:
      'Email verification service is not configured yet on the server. Please configure SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) or RESEND_API_KEY in Azure Environment variables.',
  };
}

export async function sendEmailVerificationOtp(params: {
  toEmail: string;
  recipientName: string;
  code: string;
  ttlMinutes?: number;
}): Promise<OtpEmailResult> {
  return deliverOtpEmail({
    ...params,
    purpose: 'EMAIL_VERIFY',
  });
}

export async function sendPasswordResetOtp(params: {
  toEmail: string;
  recipientName: string;
  code: string;
  ttlMinutes?: number;
}): Promise<OtpEmailResult> {
  return deliverOtpEmail({
    ...params,
    purpose: 'PASSWORD_RESET',
  });
}
