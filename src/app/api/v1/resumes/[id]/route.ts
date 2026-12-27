import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { ParsedResumeSchema } from '@/types/domain';
import { createResumeVersionSnapshot } from '@/services/resume-version-helper';
import { safeJsonParse } from '@/lib/utils';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const prisma = await getDb();

  // Strict tenant isolation: userId must match auth.user.id
  const resume = await prisma.resume.findFirst({
    where: { id, userId: auth.user.id },
    include: {
      documentFile: true,
      versions: {
        orderBy: { versionNumber: 'desc' },
      },
    },
  });

  if (!resume) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
  }

  return NextResponse.json({
    resume: {
      id: resume.id,
      title: resume.title,
      isOriginal: resume.isOriginal,
      rawText: resume.rawText,
      parsedData: safeJsonParse(resume.parsedDataJson, {}),
      verifiedData: safeJsonParse(resume.verifiedDataJson, {}),
      versions: resume.versions,
      hasOriginalFile: Boolean(resume.documentFile),
      createdAt: resume.createdAt,
      updatedAt: resume.updatedAt,
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const prisma = await getDb();

  const existing = await prisma.resume.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
  }

  const body = await req.json();

  // Action: Duplicate document without mutating original
  if (body.action === 'DUPLICATE') {
    const verified = ParsedResumeSchema.parse(safeJsonParse(existing.verifiedDataJson, {}));
    const copy = await prisma.resume.create({
      data: {
        userId: auth.user.id,
        sourceResumeId: existing.id,
        title: `${existing.title} (Copy)`,
        isOriginal: false,
        rawText: existing.rawText,
        parsedDataJson: existing.parsedDataJson,
        verifiedDataJson: existing.verifiedDataJson,
      },
    });
    const version = await createResumeVersionSnapshot({
      resumeId: copy.id,
      label: 'Duplicated Draft',
      parsedData: verified,
    });
    return NextResponse.json({ resumeId: copy.id, versionId: version.id });
  }

  // Update title and/or user-corrected verifiedData (never overwrites original rawText or parsedDataJson!)
  const nextTitle = typeof body.title === 'string' && body.title.trim()
    ? body.title.trim().slice(0, 120)
    : existing.title;

  let nextVerifiedJson = existing.verifiedDataJson;
  let parsedVerified = null;

  if (body.verifiedData) {
    const check = ParsedResumeSchema.safeParse(body.verifiedData);
    if (!check.success) {
      return NextResponse.json(
        { error: check.error.issues[0]?.message || 'Invalid resume structure' },
        { status: 400 }
      );
    }
    parsedVerified = check.data;
    nextVerifiedJson = JSON.stringify(parsedVerified);
  }

  const updated = await prisma.resume.update({
    where: { id: existing.id },
    data: {
      title: nextTitle,
      verifiedDataJson: nextVerifiedJson,
    },
  });

  let createdVersionId: string | undefined;
  if (parsedVerified && body.createVersionSnapshot !== false) {
    const ver = await createResumeVersionSnapshot({
      resumeId: existing.id,
      label: body.versionLabel || 'Candidate Verified Facts',
      parsedData: parsedVerified,
    });
    createdVersionId = ver.id;
  }

  return NextResponse.json({
    ok: true,
    title: updated.title,
    verifiedData: safeJsonParse(updated.verifiedDataJson, {}),
    versionId: createdVersionId,
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const prisma = await getDb();

  const existing = await prisma.resume.findFirst({
    where: { id, userId: auth.user.id },
    include: { documentFile: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Resume not found' }, { status: 404 });
  }

  if (existing.documentFile?.storagePath && fs.existsSync(existing.documentFile.storagePath)) {
    fs.unlinkSync(existing.documentFile.storagePath);
  }

  await prisma.resume.delete({ where: { id: existing.id } });
  if (existing.documentFileId) {
    await prisma.documentFile.delete({ where: { id: existing.documentFileId } }).catch(() => {});
  }

  return NextResponse.json({ ok: true });
}
