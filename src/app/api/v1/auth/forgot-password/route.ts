import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { createVerificationOrResetToken, hashPassword, sha256Hex } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';

const ForgotSchema = z.object({
  email: z.string().trim().email().transform((s) => s.toLowerCase()),
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`forgot:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = ForgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  const prisma = await getDb();
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  let devResetLink: string | undefined;

  if (user) {
    const token = await createVerificationOrResetToken(user.id, 'PASSWORD_RESET', 30);
    const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim());
    if (!smtpConfigured) {
      devResetLink = `/reset-password?token=${token}`;
    }
  }

  return NextResponse.json({
    message: 'If an account matches that email, a password reset link has been generated.',
    devResetLink,
  });
}

const ResetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8).max(128),
});

export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parsed = ResetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid reset request.' },
      { status: 400 }
    );
  }

  const prisma = await getDb();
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

  return NextResponse.json({ message: 'Password updated successfully. You may now sign in.' });
}
