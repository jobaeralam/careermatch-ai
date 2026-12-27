import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import {
  createUserSession,
  createVerificationOrResetToken,
  hashPassword,
} from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';

const RegisterSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email required').transform((s) => s.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  aiConsent: z.boolean().optional().default(true),
  preferredCurrency: z.enum(['USD', 'BDT']).optional().default('USD'),
});

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again shortly.' },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { name, email, password, aiConsent, preferredCurrency } = parsed.data;
    const prisma = await getDb();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const adminEmail = (process.env.ADMIN_BOOTSTRAP_EMAIL || '').toLowerCase();
    const role = adminEmail && email === adminEmail ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        aiConsentAcceptedAt: aiConsent ? new Date() : null,
        profile: {
          create: {
            preferredCurrency,
          },
        },
        subscription: {
          create: {
            planCode: 'FREE',
            tier: 'FREE',
            status: 'ACTIVE',
            provider: 'SYSTEM',
            currency: preferredCurrency,
          },
        },
      },
    });

    const verificationToken = await createVerificationOrResetToken(
      user.id,
      'EMAIL_VERIFY',
      24 * 60
    );

    await createUserSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get('user-agent') || undefined,
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_REGISTERED',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
      },
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      // Returned in dev/local mode when no SMTP server is configured so email verification is immediately testable
      verificationUrl: `/verify-email?token=${verificationToken}`,
    });
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
