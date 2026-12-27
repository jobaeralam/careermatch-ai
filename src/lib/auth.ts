import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { getDb } from '@/lib/db';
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

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createUserSession(
  userId: string,
  meta?: { ipAddress?: string; userAgent?: string }
): Promise<string> {
  const prisma = await getDb();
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

  const jwt = await new SignJWT({ sid: session.id, raw: rawToken, uid: userId })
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

export async function getCurrentAuth(): Promise<AuthenticatedContext | null> {
  try {
    const cookieStore = await cookies();
    const jwt = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!jwt) return null;

    const { payload } = await jwtVerify(jwt, getSecretKey());
    if (typeof payload.raw !== 'string' || typeof payload.uid !== 'string') {
      return null;
    }

    const prisma = await getDb();
    const session = await prisma.session.findUnique({
      where: { tokenHash: sha256Hex(payload.raw) },
      include: {
        user: {
          include: {
            subscription: true,
          },
        },
      },
    });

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
