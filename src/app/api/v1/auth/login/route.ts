import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ensureDefaultAdminUser, getDb } from '@/lib/db';
import { createUserSession, verifyPassword } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';

const LoginSchema = z.object({
  email: z.string().trim().email().transform((s) => s.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait a minute.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 400 });
    }

    const prisma = await getDb();
    let user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });

    const configuredAdminEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || '')
      .trim()
      .toLowerCase();
    if (
      !user &&
      (parsed.data.email === 'admin@careermatch.ai' ||
        (configuredAdminEmail && parsed.data.email === configuredAdminEmail))
    ) {
      await ensureDefaultAdminUser(prisma);
      user = await prisma.user.findUnique({
        where: { email: parsed.data.email },
      });
    }

    if (!user || !user.passwordHash) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.isSuspended) {
      return NextResponse.json(
        { error: 'This account has been suspended. Contact support.' },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    await createUserSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get('user-agent') || undefined,
    });

    if (!user.emailVerifiedAt && user.role !== 'ADMIN') {
      const { createEmailVerificationOtp } = await import('@/lib/auth');
      const { sendEmailVerificationOtp } = await import('@/services/email-service');
      const otp = await createEmailVerificationOtp(user.id, 15);
      const delivery = await sendEmailVerificationOtp({
        toEmail: user.email,
        recipientName: user.name,
        code: otp.code,
        ttlMinutes: 15,
      });

      return NextResponse.json({
        requiresEmailVerification: true,
        emailDeliveryMode: delivery.mode,
        emailError: delivery.delivered ? null : delivery.error,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
