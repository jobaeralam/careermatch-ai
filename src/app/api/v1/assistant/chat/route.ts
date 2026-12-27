import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { checkRateLimit } from '@/lib/rate-limit';
import { ParsedJobDescriptionSchema, ParsedResumeSchema } from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import { answerCareerAssistantQuery } from '@/services/career-suite-services';

export async function POST(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rl = checkRateLimit(`assistant:${auth.user.id}`, 25, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Please wait a moment before sending more messages.' },
      { status: 429 }
    );
  }

  const body = await req.json();
  const question = String(body.question || '').trim();
  if (!question) {
    return NextResponse.json({ error: 'Ask a career or resume question.' }, { status: 400 });
  }

  const prisma = await getDb();
  const [resume, job] = await Promise.all([
    body.resumeId
      ? prisma.resume.findFirst({ where: { id: String(body.resumeId), userId: auth.user.id } })
      : prisma.resume.findFirst({
          where: { userId: auth.user.id },
          orderBy: { updatedAt: 'desc' },
        }),
    body.jobDescriptionId
      ? prisma.jobDescription.findFirst({
          where: { id: String(body.jobDescriptionId), userId: auth.user.id },
        })
      : prisma.jobDescription.findFirst({
          where: { userId: auth.user.id },
          orderBy: { updatedAt: 'desc' },
        }),
  ]);

  const parsedResume = resume
    ? ParsedResumeSchema.parse(safeJsonParse(resume.verifiedDataJson, {}))
    : null;
  const parsedJd = job
    ? ParsedJobDescriptionSchema.parse(safeJsonParse(job.parsedDataJson, {}))
    : null;

  const reply = await answerCareerAssistantQuery({
    userId: auth.user.id,
    userHasAiConsent: Boolean(auth.user.aiConsentAcceptedAt),
    question,
    resume: parsedResume,
    jd: parsedJd,
    jdRawText: job?.rawText,
  });

  return NextResponse.json({ reply });
}
