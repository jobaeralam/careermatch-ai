import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import {
  createEmailVerificationOtp,
  createUserSession,
  hashPassword,
} from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  isEmailDeliveryConfigured,
  sendEmailVerificationOtp,
} from '@/services/email-service';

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

    if (!isEmailDeliveryConfigured()) {
      return NextResponse.json(
        {
          error:
            'Email delivery is not configured on the server yet. Please configure SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) or RESEND_API_KEY in Azure Environment variables to send 6-digit verification emails.',
        },
        { status: 503 }
      );
    }

    const { name, email, password, aiConsent, preferredCurrency } = parsed.data;
    const prisma = await getDb();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (!existing.emailVerifiedAt) {
        const updatedHash = await hashPassword(password);
        const updatedUser = await prisma.user.update({
          where: { id: existing.id },
          data: {
            name,
            passwordHash: updatedHash,
            aiConsentAcceptedAt: aiConsent ? new Date() : null,
          },
        });
        const otp = await createEmailVerificationOtp(updatedUser.id, 15);
        const delivery = await sendEmailVerificationOtp({
          toEmail: updatedUser.email,
          recipientName: updatedUser.name,
          code: otp.code,
          ttlMinutes: 15,
        });

        if (!delivery.delivered) {
          return NextResponse.json(
            { error: delivery.error || 'Could not deliver verification email.' },
            { status: 502 }
          );
        }

        await createUserSession(updatedUser.id, {
          ipAddress: ip,
          userAgent: req.headers.get('user-agent') || undefined,
        });

        return NextResponse.json({
          requiresEmailVerification: true,
          emailDeliveryMode: delivery.mode,
          user: {
            id: updatedUser.id,
            name: updatedUser.name,
            email: updatedUser.email,
            role: updatedUser.role,
          },
        });
      }

      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in.' },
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
        emailVerifiedAt: null,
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

    const otp = await createEmailVerificationOtp(user.id, 15);
    const delivery = await sendEmailVerificationOtp({
      toEmail: user.email,
      recipientName: user.name,
      code: otp.code,
      ttlMinutes: 15,
    });

    if (!delivery.delivered) {
      return NextResponse.json(
        { error: delivery.error || 'Could not send verification email to your address.' },
        { status: 502 }
      );
    }

    await createUserSession(user.id, {
      ipAddress: ip,
      userAgent: req.headers.get('user-agent') || undefined,
    });

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'USER_REGISTERED_OTP_SENT',
        targetType: 'User',
        targetId: user.id,
        ipAddress: ip,
      },
    });

    return NextResponse.json({
      requiresEmailVerification: true,
      emailDeliveryMode: delivery.mode,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
