import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';

const VALID_STATUSES = [
  'INTERESTED',
  'PREPARING',
  'APPLIED',
  'ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
];

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const prisma = await getDb();
  const applications = await prisma.jobApplication.findMany({
    where: { userId: auth.user.id },
    orderBy: { updatedAt: 'desc' },
    include: {
      resume: { select: { id: true, title: true } },
      resumeVersion: { select: { id: true, versionNumber: true, label: true } },
      jobDescription: { select: { id: true, title: true } },
    },
  });

  const statusCounts: Record<string, number> = {};
  for (const st of VALID_STATUSES) statusCounts[st] = 0;
  for (const app of applications) {
    statusCounts[app.status] = (statusCounts[app.status] || 0) + 1;
  }

  return NextResponse.json({ applications, statusCounts });
}

export async function POST(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const company = String(body.company || '').trim();
  const jobTitle = String(body.jobTitle || '').trim();
  if (!company || !jobTitle) {
    return NextResponse.json(
      { error: 'Company and Job Title are required.' },
      { status: 400 }
    );
  }

  const prisma = await getDb();
  const status = VALID_STATUSES.includes(body.status) ? body.status : 'INTERESTED';

  const created = await prisma.jobApplication.create({
    data: {
      userId: auth.user.id,
      company,
      jobTitle,
      status,
      resumeId: body.resumeId || null,
      resumeVersionId: body.resumeVersionId || null,
      jobDescriptionId: body.jobDescriptionId || null,
      matchScore: body.matchScore ? Number(body.matchScore) : null,
      applicationDate: body.applicationDate ? new Date(body.applicationDate) : null,
      interviewDate: body.interviewDate ? new Date(body.interviewDate) : null,
      jobUrl: body.jobUrl ? String(body.jobUrl) : null,
      notes: body.notes ? String(body.notes) : null,
    },
  });

  return NextResponse.json({ application: created });
}

export async function PATCH(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const prisma = await getDb();

  const existing = await prisma.jobApplication.findFirst({
    where: { id: String(body.id), userId: auth.user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Application not found' }, { status: 404 });
  }

  const updated = await prisma.jobApplication.update({
    where: { id: existing.id },
    data: {
      company: body.company ? String(body.company) : existing.company,
      jobTitle: body.jobTitle ? String(body.jobTitle) : existing.jobTitle,
      status: VALID_STATUSES.includes(body.status) ? body.status : existing.status,
      matchScore:
        body.matchScore !== undefined ? Number(body.matchScore) : existing.matchScore,
      applicationDate:
        body.applicationDate !== undefined
          ? body.applicationDate
            ? new Date(body.applicationDate)
            : null
          : existing.applicationDate,
      interviewDate:
        body.interviewDate !== undefined
          ? body.interviewDate
            ? new Date(body.interviewDate)
            : null
          : existing.interviewDate,
      notes: body.notes !== undefined ? String(body.notes) : existing.notes,
    },
  });

  return NextResponse.json({ application: updated });
}

export async function DELETE(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id') || '';
  const prisma = await getDb();

  await prisma.jobApplication.deleteMany({
    where: { id, userId: auth.user.id },
  });

  return NextResponse.json({ ok: true });
}
