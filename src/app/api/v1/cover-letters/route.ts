import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { checkQuotaForAction, recordUsage } from '@/lib/quota';
import { ParsedJobDescriptionSchema, ParsedResumeSchema } from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import { generateGroundedCoverLetter } from '@/services/career-suite-services';
import { generateSimpleTextDocumentExport } from '@/services/export-service';

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const prisma = await getDb();
  const letters = await prisma.coverLetter.findMany({
    where: { userId: auth.user.id },
    orderBy: { updatedAt: 'desc' },
  });

  return NextResponse.json({ coverLetters: letters });
}

export async function POST(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();

  // Export existing cover letter to PDF or DOCX
  if (body.action === 'EXPORT') {
    const prisma = await getDb();
    const letter = await prisma.coverLetter.findFirst({
      where: { id: String(body.id), userId: auth.user.id },
    });
    if (!letter) {
      return NextResponse.json({ error: 'Cover letter not found' }, { status: 404 });
    }
    const format = body.format === 'docx' ? 'docx' : 'pdf';
    const buffer = await generateSimpleTextDocumentExport({
      title: letter.title,
      bodyText: letter.content,
      format,
    });
    const safeName = letter.title.replace(/[^a-zA-Z0-9_-]/g, '_');
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          format === 'docx'
            ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            : 'application/pdf',
        'Content-Disposition': `attachment; filename="${safeName}.${format}"`,
      },
    });
  }

  const quota = await checkQuotaForAction(auth.user.id, auth.plan, 'COVER_LETTER');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.reason }, { status: 403 });
  }

  const prisma = await getDb();
  const resume = await prisma.resume.findFirst({
    where: { id: String(body.resumeId || ''), userId: auth.user.id },
  });
  if (!resume) {
    return NextResponse.json({ error: 'Select a valid resume.' }, { status: 404 });
  }

  const job = body.jobDescriptionId
    ? await prisma.jobDescription.findFirst({
        where: { id: String(body.jobDescriptionId), userId: auth.user.id },
      })
    : null;

  const parsedResume = ParsedResumeSchema.parse(safeJsonParse(resume.verifiedDataJson, {}));
  const parsedJd = job
    ? ParsedJobDescriptionSchema.parse(safeJsonParse(job.parsedDataJson, {}))
    : null;

  const companyName = String(body.company || job?.company || 'Hiring Company').trim();
  const targetRole = String(body.targetRole || job?.title || 'Target Position').trim();
  const variant = body.variant === 'SHORT' ? 'SHORT' : 'PROFESSIONAL';

  const generated = await generateGroundedCoverLetter({
    userId: auth.user.id,
    userHasAiConsent: Boolean(auth.user.aiConsentAcceptedAt),
    resume: parsedResume,
    jd: parsedJd,
    companyName,
    targetRole,
    variant,
  });

  const saved = await prisma.coverLetter.create({
    data: {
      userId: auth.user.id,
      resumeId: resume.id,
      jobDescriptionId: job?.id ?? null,
      title: `${targetRole} — ${companyName} (${variant})`,
      company: companyName,
      targetRole,
      variant,
      content: generated.content,
      evidenceUsedJson: JSON.stringify(generated.evidenceUsed),
    },
  });

  await recordUsage(auth.user.id, 'COVER_LETTER', saved.id);
  return NextResponse.json({ coverLetter: saved });
}

export async function PATCH(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const prisma = await getDb();
  const existing = await prisma.coverLetter.findFirst({
    where: { id: String(body.id), userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Cover letter not found' }, { status: 404 });
  }

  const updated = await prisma.coverLetter.update({
    where: { id: existing.id },
    data: {
      title: body.title ? String(body.title) : existing.title,
      content: body.content !== undefined ? String(body.content) : existing.content,
    },
  });

  return NextResponse.json({ coverLetter: updated });
}

export async function DELETE(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id') || '';
  const prisma = await getDb();

  await prisma.coverLetter.deleteMany({
    where: { id, userId: auth.user.id },
  });

  return NextResponse.json({ ok: true });
}
