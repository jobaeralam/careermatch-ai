import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { checkQuotaForAction, recordUsage } from '@/lib/quota';
import { ParsedJobDescriptionSchema, ParsedResumeSchema } from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import {
  evaluatePracticeAnswerDeterministically,
  generateTailoredInterviewPrep,
} from '@/services/career-suite-services';

export async function GET(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const jobDescriptionId = searchParams.get('jobDescriptionId');

  const prisma = await getDb();
  const questions = await prisma.interviewQuestion.findMany({
    where: {
      userId: auth.user.id,
      ...(jobDescriptionId ? { jobDescriptionId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 40,
  });

  return NextResponse.json({ questions });
}

export async function POST(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const prisma = await getDb();

  // Mode 1: Practice Answer Evaluation
  if (body.action === 'PRACTICE') {
    const q = await prisma.interviewQuestion.findFirst({
      where: { id: String(body.questionId), userId: auth.user.id },
      include: { resume: true },
    });
    if (!q) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }
    const parsedResume = ParsedResumeSchema.parse(safeJsonParse(q.resume.verifiedDataJson, {}));
    const practiceAnswer = String(body.practiceAnswer || '').trim();
    if (practiceAnswer.length < 10) {
      return NextResponse.json(
        { error: 'Please write at least a short response to receive feedback.' },
        { status: 400 }
      );
    }

    const evaluation = evaluatePracticeAnswerDeterministically({
      question: q.question,
      practiceAnswer,
      resume: parsedResume,
    });

    const updated = await prisma.interviewQuestion.update({
      where: { id: q.id },
      data: {
        userPracticeAnswer: practiceAnswer,
        aiFeedback: evaluation.feedback,
        practiceScore: evaluation.score,
      },
    });

    return NextResponse.json({ question: updated });
  }

  // Mode 2: Generate new question set for Resume + JD
  const quota = await checkQuotaForAction(auth.user.id, auth.plan, 'INTERVIEW_PREP');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.reason }, { status: 403 });
  }

  const [resume, job] = await Promise.all([
    prisma.resume.findFirst({ where: { id: String(body.resumeId || ''), userId: auth.user.id } }),
    prisma.jobDescription.findFirst({
      where: { id: String(body.jobDescriptionId || ''), userId: auth.user.id },
    }),
  ]);

  if (!resume || !job) {
    return NextResponse.json(
      { error: 'Select both a resume and a job description.' },
      { status: 404 }
    );
  }

  const parsedResume = ParsedResumeSchema.parse(safeJsonParse(resume.verifiedDataJson, {}));
  const parsedJd = ParsedJobDescriptionSchema.parse(safeJsonParse(job.parsedDataJson, {}));

  const generated = await generateTailoredInterviewPrep({
    userId: auth.user.id,
    userHasAiConsent: Boolean(auth.user.aiConsentAcceptedAt),
    resume: parsedResume,
    jd: parsedJd,
    jdRawText: job.rawText,
  });

  await Promise.all([
    generated.length > 0
      ? prisma.interviewQuestion.createMany({
          data: generated.map((item) => ({
            userId: auth.user.id,
            resumeId: resume.id,
            jobDescriptionId: job.id,
            category: item.category,
            question: item.question,
            modelAnswerOutline: item.modelAnswerOutline,
            evidenceUsed: item.evidenceUsed,
          })),
        })
      : Promise.resolve(),
    recordUsage(auth.user.id, 'INTERVIEW_PREP', job.id),
  ]);

  const saved = await prisma.interviewQuestion.findMany({
    where: { userId: auth.user.id, jobDescriptionId: job.id },
    orderBy: { createdAt: 'desc' },
    take: generated.length || 10,
  });

  return NextResponse.json({ questions: saved });
}
