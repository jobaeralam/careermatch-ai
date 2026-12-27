import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import {
  ParsedJobDescriptionSchema,
  ParsedResumeSchema,
  ScoringWeightsSchema,
} from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import { runDeterministicATSAnalysis } from '@/services/ats-scoring-service';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const prisma = await getDb();

  const analysis = await prisma.resumeAnalysis.findFirst({
    where: { id, userId: auth.user.id },
    include: {
      resume: {
        select: {
          id: true,
          title: true,
          isOriginal: true,
          versions: { orderBy: { versionNumber: 'desc' }, take: 3 },
        },
      },
      resumeVersion: {
        select: { id: true, versionNumber: true, label: true, changeDiffJson: true },
      },
      jobDescription: {
        select: { id: true, title: true, company: true, location: true },
      },
      jobMatches: {
        include: { requirement: true },
      },
      keywordMatches: {
        include: { keyword: true },
      },
      recommendations: {
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!analysis) {
    return NextResponse.json({ error: 'Analysis not found' }, { status: 404 });
  }

  const allowFullGap = auth.plan.limits.allowFullKeywordGap;

  return NextResponse.json({
    analysis: {
      ...analysis,
      weightsConfig: safeJsonParse(analysis.weightsConfigJson, {}),
      missingMandatoryItems: safeJsonParse<string[]>(analysis.missingMandatoryJson, []),
      experienceBreakdown: safeJsonParse(analysis.experienceBreakdownJson, []),
      educationBreakdown: safeJsonParse(analysis.educationBreakdownJson, {}),
      changeDiff: safeJsonParse(analysis.resumeVersion?.changeDiffJson, []),
      allowFullGap,
      allowAiRewrite: auth.plan.limits.allowAiRewrite,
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
  const body = await req.json();
  const nextWeights = ScoringWeightsSchema.parse(body.weights);

  const prisma = await getDb();
  const existing = await prisma.resumeAnalysis.findFirst({
    where: { id, userId: auth.user.id },
    include: {
      resume: true,
      jobDescription: { include: { requirements: true } },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Analysis not found' }, { status: 404 });
  }

  const parsedResume = ParsedResumeSchema.parse(safeJsonParse(existing.resume.verifiedDataJson, {}));
  const parsedJd = ParsedJobDescriptionSchema.parse(
    safeJsonParse(existing.jobDescription.parsedDataJson, {})
  );

  const recalculated = runDeterministicATSAnalysis({
    resume: parsedResume,
    jd: parsedJd,
    jdRawText: existing.jobDescription.rawText,
    requirements: existing.jobDescription.requirements.map((r) => ({
      category: r.category as never,
      requirementType: r.requirementType as never,
      text: r.text,
      normalizedKey: r.normalizedKey,
      importanceWeight: r.importanceWeight,
      frequency: r.frequency,
      minYears: r.minYears,
    })),
    customWeights: nextWeights,
  });

  await prisma.resumeAnalysis.update({
    where: { id: existing.id },
    data: {
      overallScore: recalculated.overallScore,
      weightsConfigJson: JSON.stringify(recalculated.weightsUsed),
      technicalScore: recalculated.subScores.technicalScore,
      experienceScore: recalculated.subScores.experienceScore,
      educationScore: recalculated.subScores.educationScore,
      certificationScore: recalculated.subScores.certificationScore,
      responsibilityScore: recalculated.subScores.responsibilityScore,
      keywordScore: recalculated.subScores.keywordScore,
      industryScore: recalculated.subScores.industryScore,
    },
  });

  return NextResponse.json({
    ok: true,
    overallScore: recalculated.overallScore,
    subScores: recalculated.subScores,
    weights: recalculated.weightsUsed,
  });
}
