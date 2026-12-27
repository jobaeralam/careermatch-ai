import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentAuth } from '@/lib/auth';

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const prisma = await getDb();
  const [user, resumes, jobDescriptions, analyses, coverLetters, interviewQuestions, applications] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.user.id },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          emailVerifiedAt: true,
          aiConsentAcceptedAt: true,
          retentionDays: true,
          createdAt: true,
          profile: true,
          subscription: true,
        },
      }),
      prisma.resume.findMany({
        where: { userId: auth.user.id },
        include: { versions: true },
      }),
      prisma.jobDescription.findMany({
        where: { userId: auth.user.id },
        include: { requirements: true },
      }),
      prisma.resumeAnalysis.findMany({
        where: { userId: auth.user.id },
        include: { recommendations: true, keywordMatches: { include: { keyword: true } } },
      }),
      prisma.coverLetter.findMany({ where: { userId: auth.user.id } }),
      prisma.interviewQuestion.findMany({ where: { userId: auth.user.id } }),
      prisma.jobApplication.findMany({ where: { userId: auth.user.id } }),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    platform: 'CareerMatch AI',
    user,
    resumes,
    jobDescriptions,
    analyses,
    coverLetters,
    interviewQuestions,
    applications,
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="careermatch-data-export-${auth.user.id}.json"`,
    },
  });
}
