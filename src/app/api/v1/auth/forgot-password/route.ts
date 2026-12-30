import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import {
  createPasswordResetOtp,
  hashPassword,
  passwordResetOtpTokenHash,
  sha256Hex,
} from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  isEmailDeliveryConfigured,
  sendPasswordResetOtp,
} from '@/services/email-service';

const ForgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').transform((s) => s.toLowerCase()),
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`forgot:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many password reset requests. Please wait 1 minute.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = ForgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Enter a valid email address.' },
      { status: 400 }
    );
  }

  if (!isEmailDeliveryConfigured()) {
    return NextResponse.json(
      {
        error:
          'Email delivery is not configured on the server yet. Please configure RESEND_API_KEY or SMTP in Azure Environment variables.',
      },
      { status: 503 }
    );
  }

  const prisma = await getDb();
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });

  if (user) {
    const otp = await createPasswordResetOtp(user.id, 15);
    const delivery = await sendPasswordResetOtp({
      toEmail: user.email,
      recipientName: user.name,
      code: otp.code,
      ttlMinutes: 15,
    });

    if (!delivery.delivered) {
      return NextResponse.json(
        { error: delivery.error || 'Could not deliver password reset verification email.' },
        { status: 502 }
      );
    }

    await prisma.auditLog
      .create({
        data: {
          actorId: user.id,
          action: 'PASSWORD_RESET_OTP_SENT',
          targetType: 'User',
          targetId: user.id,
          ipAddress: ip,
        },
      })
      .catch(() => {});
  }

  // Never leak any reset link or code in the HTTP response!
  return NextResponse.json({
    ok: true,
    requiresOtp: true,
    message:
      'If an account matches that email address, we sent a 6-digit verification code to your inbox.',
  });
}

const ResetSchema = z.object({
  email: z.string().trim().email().transform((s) => s.toLowerCase()).optional(),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code sent to your email.')
    .optional(),
  token: z.string().min(10).optional(),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

export async function PUT(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`reset-verify:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Please wait 1 minute.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = ResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid password reset request.' },
      { status: 400 }
    );
  }

  const prisma = await getDb();

  // Primary Flow: 6-Digit Email Verification Code + New Password
  if (parsed.data.code) {
    if (!parsed.data.email) {
      return NextResponse.json(
        { error: 'Email address is required to verify your 6-digit reset code.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid or expired 6-digit verification code.' },
        { status: 400 }
      );
    }

    const expectedHash = passwordResetOtpTokenHash(user.id, parsed.data.code);
    const record = await prisma.authToken.findUnique({
      where: { tokenHash: expectedHash },
    });

    if (
      !record ||
      record.userId !== user.id ||
      record.type !== 'PASSWORD_RESET' ||
      record.usedAt ||
      record.expiresAt.getTime() < Date.now()
    ) {
      return NextResponse.json(
        {
          error:
            'Invalid or expired 6-digit verification code. Please check your inbox or request a new code.',
        },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          // Proving ownership of the inbox also verifies the email address if not yet verified
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
        },
      }),
      prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.session.deleteMany({
        where: { userId: user.id },
      }),
      prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'USER_PASSWORD_RESET_OTP_VERIFIED',
          targetType: 'User',
          targetId: user.id,
          ipAddress: ip,
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      message: 'Password updated successfully! You can now sign in with your new password.',
    });
  }

  // Legacy fallback if a 48-hex-char one-time token URL was used
  if (parsed.data.token) {
    const record = await prisma.authToken.findUnique({
      where: { tokenHash: sha256Hex(parsed.data.token) },
    });

    if (
      !record ||
      record.type !== 'PASSWORD_RESET' ||
      record.usedAt ||
      record.expiresAt.getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: 'This password reset link is invalid or has expired.' },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.session.deleteMany({
        where: { userId: record.userId },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      message: 'Password updated successfully! You can now sign in.',
    });
  }

  return NextResponse.json(
    { error: 'Please enter the 6-digit verification code sent to your email.' },
    { status: 400 }
  );
}
