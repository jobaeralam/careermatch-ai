import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import {
  createEmailVerificationOtp,
  createUserSession,
  emailOtpTokenHash,
  getCurrentAuth,
  sha256Hex,
} from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { sendEmailVerificationOtp } from '@/services/email-service';

const VerifyOtpSchema = z.object({
  email: z.string().trim().email().transform((s) => s.toLowerCase()).optional(),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a valid 6-digit verification code.')
    .optional(),
  token: z.string().min(10).optional(),
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`verify-otp:${ip}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many verification attempts. Please wait 1 minute.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = VerifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Enter a valid 6-digit verification code.' },
      { status: 400 }
    );
  }

  const prisma = await getDb();

  // Mode A: 6-digit OTP verification (primary signup verification flow)
  if (parsed.data.code) {
    const auth = await getCurrentAuth();
    const targetEmail = parsed.data.email || auth?.user.email;

    if (!targetEmail) {
      return NextResponse.json(
        { error: 'Email address is required to verify your 6-digit code.' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: targetEmail },
    });

    if (!user) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    if (user.emailVerifiedAt) {
      await createUserSession(user.id, {
        ipAddress: ip,
        userAgent: req.headers.get('user-agent') || undefined,
      });
      return NextResponse.json({
        ok: true,
        alreadyVerified: true,
        message: 'Email address is already verified.',
      });
    }

    const expectedHash = emailOtpTokenHash(user.id, parsed.data.code);
    const record = await prisma.authToken.findUnique({
      where: { tokenHash: expectedHash },
    });

    if (
      !record ||
      record.userId !== user.id ||
      record.type !== 'EMAIL_VERIFY' ||
      record.usedAt ||
      record.expiresAt.getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: 'Invalid or expired 6-digit verification code. Please check the code or request a new one.' },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      }),
      prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'USER_EMAIL_VERIFIED_OTP',
          targetType: 'User',
          targetId: user.id,
          ipAddress: ip,
        },
      }),
    ]);

    // Refresh session JWT so `ev: true` is persisted in cookie
    await createUserSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({
      ok: true,
      message: 'Email verified successfully! Redirecting to your workspace...',
    });
  }

  // Mode B: Legacy token URL support
  if (parsed.data.token) {
    const record = await prisma.authToken.findUnique({
      where: { tokenHash: sha256Hex(parsed.data.token) },
    });

    if (
      !record ||
      record.type !== 'EMAIL_VERIFY' ||
      record.usedAt ||
      record.expiresAt.getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: 'Verification link is invalid or has expired.' },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
      prisma.authToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await createUserSession(record.userId, {
      ipAddress: ip,
      userAgent: req.headers.get('user-agent') || undefined,
    });

    return NextResponse.json({ ok: true, message: 'Email address verified.' });
  }

  return NextResponse.json(
    { error: 'Please enter your 6-digit verification code.' },
    { status: 400 }
  );
}

// PUT /api/v1/auth/verify-email -> Resend a fresh 6-digit verification code
const ResendOtpSchema = z.object({
  email: z.string().trim().email().transform((s) => s.toLowerCase()).optional(),
});

export async function PUT(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`resend-otp:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Please wait a moment before requesting another verification code.' },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const parsed = ResendOtpSchema.safeParse(body);
  const auth = await getCurrentAuth();
  const targetEmail = (parsed.success ? parsed.data.email : undefined) || auth?.user.email;

  if (!targetEmail) {
    return NextResponse.json(
      { error: 'Enter a valid email address to resend your verification code.' },
      { status: 400 }
    );
  }

  const prisma = await getDb();
  const user = await prisma.user.findUnique({ where: { email: targetEmail } });

  if (!user) {
    return NextResponse.json(
      { error: 'No pending account found for that email address.' },
      { status: 404 }
    );
  }

  if (user.emailVerifiedAt) {
    return NextResponse.json({
      ok: true,
      alreadyVerified: true,
      message: 'Your email is already verified.',
    });
  }

  const otp = await createEmailVerificationOtp(user.id, 15);
  const delivery = await sendEmailVerificationOtp({
    toEmail: user.email,
    recipientName: user.name,
    code: otp.code,
    ttlMinutes: 15,
  });

  if (!delivery.delivered) {
    return NextResponse.json(
      { error: delivery.error || 'Could not send verification email.' },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    emailDeliveryMode: delivery.mode,
    message: `Sent a new 6-digit verification code to ${user.email}.`,
  });
}
