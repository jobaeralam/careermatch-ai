import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { clearUserSession, getCurrentAuth } from '@/lib/auth';
import { getPrivateStorageRoot } from '@/services/storage-service';

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const prisma = await getDb();
  const profile = await prisma.userProfile.findUnique({
    where: { userId: auth.user.id },
  });

  return NextResponse.json({
    user: auth.user,
    profile,
    plan: auth.plan,
    subscriptionCode: auth.subscriptionCode,
  });
}

const UpdateAccountSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  headline: z.string().max(160).optional(),
  phone: z.string().max(40).optional(),
  location: z.string().max(120).optional(),
  linkedinUrl: z.string().max(240).optional(),
  portfolioUrl: z.string().max(240).optional(),
  websiteUrl: z.string().max(240).optional(),
  targetRole: z.string().max(140).optional(),
  targetIndustry: z.string().max(140).optional(),
  preferredCurrency: z.enum(['USD', 'BDT']).optional(),
  retentionDays: z.number().int().min(7).max(1825).optional(),
  aiConsent: z.boolean().optional(),
  verifiedReview: z.string().trim().min(15).max(360).optional(),
});

export async function PATCH(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = UpdateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid profile fields' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const prisma = await getDb();

  await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      ...(data.name ? { name: data.name } : {}),
      ...(data.retentionDays ? { retentionDays: data.retentionDays } : {}),
      ...(typeof data.aiConsent === 'boolean'
        ? { aiConsentAcceptedAt: data.aiConsent ? new Date() : null }
        : {}),
    },
  });

  const profile = await prisma.userProfile.upsert({
    where: { userId: auth.user.id },
    update: {
      ...(data.headline !== undefined ? { headline: data.headline } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.location !== undefined ? { location: data.location } : {}),
      ...(data.linkedinUrl !== undefined ? { linkedinUrl: data.linkedinUrl } : {}),
      ...(data.portfolioUrl !== undefined ? { portfolioUrl: data.portfolioUrl } : {}),
      ...(data.websiteUrl !== undefined ? { websiteUrl: data.websiteUrl } : {}),
      ...(data.targetRole !== undefined ? { targetRole: data.targetRole } : {}),
      ...(data.targetIndustry !== undefined ? { targetIndustry: data.targetIndustry } : {}),
      ...(data.preferredCurrency !== undefined ? { preferredCurrency: data.preferredCurrency } : {}),
    },
    create: {
      userId: auth.user.id,
      headline: data.headline ?? null,
      phone: data.phone ?? null,
      location: data.location ?? null,
      linkedinUrl: data.linkedinUrl ?? null,
      portfolioUrl: data.portfolioUrl ?? null,
      websiteUrl: data.websiteUrl ?? null,
      targetRole: data.targetRole ?? null,
      targetIndustry: data.targetIndustry ?? null,
      preferredCurrency: data.preferredCurrency ?? 'USD',
    },
  });

  // Optional genuine verified user feedback submission
  if (data.verifiedReview) {
    const analysisCount = await prisma.resumeAnalysis.count({
      where: { userId: auth.user.id },
    });
    if (analysisCount > 0) {
      const existingSetting = await prisma.systemSetting.findUnique({
        where: { key: 'verified_reviews' },
      });
      const list = existingSetting ? (JSON.parse(existingSetting.valueJson) as Array<Record<string, string>>) : [];
      const filtered = list.filter((item) => item.userId !== auth.user.id);
      filtered.unshift({
        id: auth.user.id,
        userId: auth.user.id,
        authorName: data.name || auth.user.name,
        authorRole: profile.targetRole || profile.headline || 'CareerMatch AI Candidate',
        comment: data.verifiedReview,
        createdAt: new Date().toISOString(),
      });

      await prisma.systemSetting.upsert({
        where: { key: 'verified_reviews' },
        update: { valueJson: JSON.stringify(filtered.slice(0, 9)) },
        create: {
          key: 'verified_reviews',
          description: 'Authentic reviews submitted by verified users who ran at least 1 analysis',
          valueJson: JSON.stringify(filtered.slice(0, 9)),
        },
      });
    }
  }

  return NextResponse.json({ ok: true, profile });
}

export async function DELETE() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const prisma = await getDb();

  // Remove private vault directory for user
  const baseStorage = path.join(getPrivateStorageRoot(), auth.user.id);
  if (fs.existsSync(baseStorage)) {
    fs.rmSync(baseStorage, { recursive: true, force: true });
  }

  await clearUserSession();
  await prisma.user.delete({ where: { id: auth.user.id } });

  return NextResponse.json({ ok: true, message: 'Account and all private documents deleted.' });
}
