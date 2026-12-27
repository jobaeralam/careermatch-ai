import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { checkQuotaForAction, recordUsage } from '@/lib/quota';
import {
  DEFAULT_SCORING_WEIGHTS,
  ParsedJobDescriptionSchema,
  ParsedResumeSchema,
  ScoringWeightsSchema,
} from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import { runDeterministicATSAnalysis } from '@/services/ats-scoring-service';
import { generatePersonalizedRecommendations } from '@/services/recommendation-service';

export async function GET() {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const prisma = await getDb();
  const analyses = await prisma.resumeAnalysis.findMany({
    where: { userId: auth.user.id },
    orderBy: { createdAt: 'desc' },
    take: 30,
    include: {
      resume: { select: { id: true, title: true, isOriginal: true } },
      jobDescription: { select: { id: true, title: true, company: true } },
    },
  });

  return NextResponse.json({ analyses });
}

export async function POST(req: Request) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const quota = await checkQuotaForAction(auth.user.id, auth.plan, 'JD_ANALYSIS');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.reason }, { status: 403 });
  }

  try {
    const body = await req.json();
    const resumeId = String(body.resumeId || '');
    const jobDescriptionId = String(body.jobDescriptionId || '');
    const customWeights = body.weights
      ? ScoringWeightsSchema.parse(body.weights)
      : DEFAULT_SCORING_WEIGHTS;

    const prisma = await getDb();
    const [resume, job] = await Promise.all([
      prisma.resume.findFirst({
        where: { id: resumeId, userId: auth.user.id },
        include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
      }),
      prisma.jobDescription.findFirst({
        where: { id: jobDescriptionId, userId: auth.user.id },
        include: { requirements: true },
      }),
    ]);

    if (!resume || !job) {
      return NextResponse.json(
        { error: 'Selected resume or job description was not found.' },
        { status: 404 }
      );
    }

    const parsedResume = ParsedResumeSchema.parse(safeJsonParse(resume.verifiedDataJson, {}));
    const parsedJd = ParsedJobDescriptionSchema.parse(safeJsonParse(job.parsedDataJson, {}));

    const dbRequirements = job.requirements.map((r) => ({
      category: r.category as never,
      requirementType: r.requirementType as never,
      text: r.text,
      normalizedKey: r.normalizedKey,
      importanceWeight: r.importanceWeight,
      frequency: r.frequency,
      minYears: r.minYears,
    }));

    const atsResult = runDeterministicATSAnalysis({
      resume: parsedResume,
      jd: parsedJd,
      jdRawText: job.rawText,
      requirements: dbRequirements,
      customWeights,
    });

    const recommendations = generatePersonalizedRecommendations({
      resume: parsedResume,
      jd: parsedJd,
      ats: atsResult,
    });

    const analysis = await prisma.resumeAnalysis.create({
      data: {
        userId: auth.user.id,
        resumeId: resume.id,
        resumeVersionId: resume.versions[0]?.id ?? null,
        jobDescriptionId: job.id,
        status: 'COMPLETED',
        overallScore: atsResult.overallScore,
        weightsConfigJson: JSON.stringify(atsResult.weightsUsed),
        technicalScore: atsResult.subScores.technicalScore,
        experienceScore: atsResult.subScores.experienceScore,
        educationScore: atsResult.subScores.educationScore,
        certificationScore: atsResult.subScores.certificationScore,
        responsibilityScore: atsResult.subScores.responsibilityScore,
        keywordScore: atsResult.subScores.keywordScore,
        industryScore: atsResult.subScores.industryScore,
        mandatoryMissingWarning: atsResult.mandatoryMissingWarning,
        missingMandatoryJson: JSON.stringify(atsResult.missingMandatoryItems),
        experienceBreakdownJson: JSON.stringify(atsResult.experienceComparison),
        educationBreakdownJson: JSON.stringify(atsResult.educationCertComparison),
      },
    });

    // Save JobMatch rows linked to job.requirements
    for (let i = 0; i < atsResult.requirementEvaluations.length; i++) {
      const ev = atsResult.requirementEvaluations[i];
      const dbReq = job.requirements[i];
      if (!dbReq) continue;
      await prisma.jobMatch.create({
        data: {
          analysisId: analysis.id,
          requirementId: dbReq.id,
          matchStatus: ev.matchStatus,
          scoreRatio: ev.scoreRatio,
          resumeEvidence: ev.resumeEvidence,
          explanation: ev.explanation,
          transferableSkillNote: ev.transferableSkillNote,
        },
      });
    }

    // Save Keyword & KeywordMatch rows
    for (const kw of atsResult.keywordEvaluations) {
      const norm = kw.keyword.toLowerCase();
      const keywordRecord = await prisma.keyword.upsert({
        where: { normalizedText: norm },
        update: {},
        create: {
          normalizedText: norm,
          displayText: kw.keyword,
          category: kw.category,
        },
      });
      await prisma.keywordMatch.create({
        data: {
          analysisId: analysis.id,
          keywordId: keywordRecord.id,
          classification: kw.classification,
          importance: kw.importance,
          jdContext: kw.jdContext,
          resumeEvidence: kw.resumeEvidence,
          whyItMatters: kw.whyItMatters,
          hasSupportingExp: kw.hasSupportingExp,
          honestRecommendation: kw.honestRecommendation,
          learningPath: kw.learningPath,
        },
      });
    }

    // Save Recommendations
    for (const rec of recommendations) {
      await prisma.recommendation.create({
        data: {
          analysisId: analysis.id,
          category: rec.category,
          priority: rec.priority,
          isFactual: rec.isFactual,
          targetSection: rec.targetSection,
          currentContent: rec.currentContent,
          problemIdentified: rec.problemIdentified,
          suggestedImprovement: rec.suggestedImprovement,
          reason: rec.reason,
          expectedImpact: rec.expectedImpact,
          evidenceNeeded: rec.evidenceNeeded,
        },
      });
    }

    await recordUsage(auth.user.id, 'JD_ANALYSIS', analysis.id);

    return NextResponse.json({ analysisId: analysis.id });
  } catch (err) {
    console.error('Analysis error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to run ATS analysis.' },
      { status: 500 }
    );
  }
}
