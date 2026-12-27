import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { sha256Hex } from '@/lib/auth';

const VerifySchema = z.object({
  token: z.string().min(10),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid verification token.' }, { status: 400 });
  }

  const prisma = await getDb();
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

  return NextResponse.json({ ok: true, message: 'Email address verified.' });
}
