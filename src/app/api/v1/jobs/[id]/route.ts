import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { ParsedJobDescriptionSchema, type ParsedJobDescriptionData } from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const prisma = await getDb();

  const job = await prisma.jobDescription.findFirst({
    where: { id, userId: auth.user.id },
    include: { requirements: { orderBy: { importanceWeight: 'desc' } } },
  });

  if (!job) {
    return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
  }

  return NextResponse.json({
    job: {
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      employmentType: job.employmentType,
      rawText: job.rawText,
      parsedData: safeJsonParse(job.parsedDataJson, {}),
      requirements: job.requirements,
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

  const existing = await prisma.jobDescription.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
  }

  const body = await req.json();
  const nextParsed = body.parsedData
    ? ParsedJobDescriptionSchema.parse(body.parsedData)
    : safeJsonParse<Partial<ParsedJobDescriptionData>>(existing.parsedDataJson, {});

  const updated = await prisma.jobDescription.update({
    where: { id: existing.id },
    data: {
      title: body.title?.trim() || nextParsed.jobTitle || existing.title,
      company: body.company !== undefined ? body.company : existing.company,
      location: body.location !== undefined ? body.location : existing.location,
      employmentType:
        body.employmentType !== undefined ? body.employmentType : existing.employmentType,
      parsedDataJson: JSON.stringify(nextParsed),
    },
  });

  if (Array.isArray(body.requirements)) {
    await prisma.jobRequirement.deleteMany({ where: { jobDescriptionId: existing.id } });
    const reqRows = body.requirements
      .filter((r: { text?: unknown }) => r?.text && String(r.text).trim())
      .map((r: Record<string, unknown>) => ({
        jobDescriptionId: existing.id,
        category: String(r.category || 'TECHNICAL'),
        requirementType: String(r.requirementType || 'EXPLICIT_REQUIRED'),
        text: String(r.text).trim(),
        normalizedKey: String(r.text).trim().toLowerCase().slice(0, 64),
        importanceWeight: Math.max(1, Math.min(10, Number(r.importanceWeight || 5))),
        frequency: Number(r.frequency || 1),
        minYears: r.minYears ? Number(r.minYears) : null,
      }));
    if (reqRows.length > 0) {
      await prisma.jobRequirement.createMany({ data: reqRows });
    }
  }

  const refreshed = await prisma.jobDescription.findUnique({
    where: { id: updated.id },
    include: { requirements: { orderBy: { importanceWeight: 'desc' } } },
  });

  return NextResponse.json({ ok: true, job: refreshed });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const prisma = await getDb();

  const existing = await prisma.jobDescription.findFirst({
    where: { id, userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Job description not found' }, { status: 404 });
  }

  await prisma.jobDescription.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
