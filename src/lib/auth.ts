import crypto from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { getDb, isUsingExternalPostgres } from '@/lib/db';
import { getPlanByCode, type PlanDefinition } from '@/lib/plans';

export const SESSION_COOKIE_NAME = 'cm_session';

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || 'cm_ai_local_dev_secret_key_9f8d7e6c5b4a3210fedcba9876543210';
  return new TextEncoder().encode(secret);
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

// Cost factor 8 provides strong brute-force resistance (~60ms in pure-JS bcryptjs)
// without stalling serverless Node workers for 300-450ms per login/signup.
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 8);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createUserSession(
  userId: string,
  meta?: { ipAddress?: string; userAgent?: string }
): Promise<string> {
  const prisma = await getDb();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      name: true,
      role: true,
      emailVerifiedAt: true,
      aiConsentAcceptedAt: true,
      retentionDays: true,
    },
  });

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  const ttlDays = Number(process.env.SESSION_TTL_DAYS || '14');
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent ?? null,
      expiresAt,
    },
  });

  const jwt = await new SignJWT({
    sid: session.id,
    raw: rawToken,
    uid: userId,
    email: user?.email,
    name: user?.name,
    role: user?.role || 'USER',
    ev: Boolean(user?.emailVerifiedAt),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ttlDays}d`)
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });

  return jwt;
}

export async function clearUserSession(): Promise<void> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    try {
      const { payload } = await jwtVerify(existing, getSecretKey());
      if (typeof payload.raw === 'string') {
        const prisma = await getDb();
        await prisma.session.deleteMany({
          where: { tokenHash: sha256Hex(payload.raw) },
        });
      }
    } catch {
      // Ignore expired or invalid JWT on logout
    }
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface AuthenticatedContext {
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    emailVerifiedAt: Date | null;
    aiConsentAcceptedAt: Date | null;
    retentionDays: number;
  };
  plan: PlanDefinition;
  subscriptionCode: string;
}

async function resolveCurrentAuthUncached(): Promise<AuthenticatedContext | null> {
  try {
    const cookieStore = await cookies();
    const jwt = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!jwt) return null;

    const { payload } = await jwtVerify(jwt, getSecretKey());
    if (typeof payload.raw !== 'string' || typeof payload.uid !== 'string') {
      return null;
    }

    const prisma = await getDb();
    let session = await prisma.session.findUnique({
      where: { tokenHash: sha256Hex(payload.raw) },
      include: {
        user: {
          include: {
            subscription: true,
          },
        },
      },
    });

    // Seamless serverless cold-start rehydration when running on ephemeral embedded PGlite without external DATABASE_URL
    if (
      !session &&
      !isUsingExternalPostgres() &&
      typeof payload.email === 'string' &&
      payload.email.includes('@')
    ) {
      const email = payload.email.toLowerCase();
      const name =
        typeof payload.name === 'string' && payload.name.trim()
          ? payload.name.trim()
          : email.split('@')[0];
      const role = payload.role === 'ADMIN' ? 'ADMIN' : 'USER';

      let user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await prisma.user.create({
          data: {
            id: payload.uid,
            email,
            name,
            role,
            emailVerifiedAt: payload.ev ? new Date() : null,
            aiConsentAcceptedAt: new Date(),
            profile: { create: { preferredCurrency: 'USD' } },
            subscription: {
              create: {
                planCode: 'FREE',
                tier: 'FREE',
                status: 'ACTIVE',
                provider: 'SYSTEM',
              },
            },
          },
        });
      }

      const expMs =
        typeof payload.exp === 'number'
          ? payload.exp * 1000
          : Date.now() + 14 * 24 * 60 * 60 * 1000;

      session = await prisma.session.create({
        data: {
          userId: user.id,
          tokenHash: sha256Hex(payload.raw),
          expiresAt: new Date(expMs),
        },
        include: {
          user: {
            include: {
              subscription: true,
            },
          },
        },
      });
    }

    if (!session || session.expiresAt.getTime() < Date.now()) {
      return null;
    }

    if (session.user.isSuspended) {
      return null;
    }

    const sub = session.user.subscription;
    const activeCode = sub && sub.status === 'ACTIVE' ? sub.planCode : 'FREE';
    const plan = getPlanByCode(activeCode);

    return {
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
        emailVerifiedAt: session.user.emailVerifiedAt,
        aiConsentAcceptedAt: session.user.aiConsentAcceptedAt,
        retentionDays: session.user.retentionDays,
      },
      plan,
      subscriptionCode: activeCode,
    };
  } catch {
    return null;
  }
}

// Deduplicates getCurrentAuth() across Next.js Server Components (e.g., DashboardLayout + DashboardPage)
// within the same HTTP request so the database is queried at most ONCE per render!
export const getCurrentAuth = cache(resolveCurrentAuthUncached);

export function emailOtpTokenHash(userId: string, sixDigitCode: string): string {
  return sha256Hex(`EMAIL_OTP:${userId}:${sixDigitCode.trim()}`);
}

export function passwordResetOtpTokenHash(userId: string, sixDigitCode: string): string {
  return sha256Hex(`PASSWORD_RESET_OTP:${userId}:${sixDigitCode.trim()}`);
}

export async function createEmailVerificationOtp(
  userId: string,
  ttlMinutes = 15
): Promise<{ code: string; expiresAt: Date }> {
  const prisma = await getDb();
  // Invalidate any previous unused EMAIL_VERIFY OTP codes for this user
  await prisma.authToken.deleteMany({
    where: {
      userId,
      type: 'EMAIL_VERIFY',
      usedAt: null,
    },
  });

  const code = String(crypto.randomInt(100000, 1000000));
  const tokenHash = emailOtpTokenHash(userId, code);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await prisma.authToken.create({
    data: {
      userId,
      tokenHash,
      type: 'EMAIL_VERIFY',
      expiresAt,
    },
  });

  return { code, expiresAt };
}

export async function createPasswordResetOtp(
  userId: string,
  ttlMinutes = 15
): Promise<{ code: string; expiresAt: Date }> {
  const prisma = await getDb();
  // Invalidate any previous unused PASSWORD_RESET OTP codes for this user
  await prisma.authToken.deleteMany({
    where: {
      userId,
      type: 'PASSWORD_RESET',
      usedAt: null,
    },
  });

  const code = String(crypto.randomInt(100000, 1000000));
  const tokenHash = passwordResetOtpTokenHash(userId, code);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await prisma.authToken.create({
    data: {
      userId,
      tokenHash,
      type: 'PASSWORD_RESET',
      expiresAt,
    },
  });

  return { code, expiresAt };
}

export async function createVerificationOrResetToken(
  userId: string,
  type: 'EMAIL_VERIFY' | 'PASSWORD_RESET',
  ttlMinutes = 60
): Promise<string> {
  const prisma = await getDb();
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

  await prisma.authToken.create({
    data: {
      userId,
      tokenHash,
      type,
      expiresAt,
    },
  });

  return rawToken;
}
