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

    // Batch-insert JobMatch, Keyword, KeywordMatch, and Recommendation rows in 4 bulk queries instead of 50+ sequential round-trips!
    const jobMatchRows = atsResult.requirementEvaluations
      .map((ev, i) => {
        const dbReq = job.requirements[i];
        if (!dbReq) return null;
        return {
          analysisId: analysis.id,
          requirementId: dbReq.id,
          matchStatus: ev.matchStatus,
          scoreRatio: ev.scoreRatio,
          resumeEvidence: ev.resumeEvidence,
          explanation: ev.explanation,
          transferableSkillNote: ev.transferableSkillNote,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    const uniqueNormalizedKws = Array.from(
      new Map(
        atsResult.keywordEvaluations.map((kw) => [
          kw.keyword.toLowerCase(),
          {
            normalizedText: kw.keyword.toLowerCase(),
            displayText: kw.keyword,
            category: kw.category,
          },
        ])
      ).values()
    );

    if (uniqueNormalizedKws.length > 0) {
      await prisma.keyword.createMany({
        data: uniqueNormalizedKws,
        skipDuplicates: true,
      });
    }

    const keywordRecords =
      uniqueNormalizedKws.length > 0
        ? await prisma.keyword.findMany({
            where: {
              normalizedText: { in: uniqueNormalizedKws.map((k) => k.normalizedText) },
            },
            select: { id: true, normalizedText: true },
          })
        : [];
    const keywordIdByNorm = new Map(keywordRecords.map((k) => [k.normalizedText, k.id]));

    const keywordMatchRows = atsResult.keywordEvaluations
      .map((kw) => {
        const kwId = keywordIdByNorm.get(kw.keyword.toLowerCase());
        if (!kwId) return null;
        return {
          analysisId: analysis.id,
          keywordId: kwId,
          classification: kw.classification,
          importance: kw.importance,
          jdContext: kw.jdContext,
          resumeEvidence: kw.resumeEvidence,
          whyItMatters: kw.whyItMatters,
          hasSupportingExp: kw.hasSupportingExp,
          honestRecommendation: kw.honestRecommendation,
          learningPath: kw.learningPath,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    await Promise.all([
      jobMatchRows.length > 0
        ? prisma.jobMatch.createMany({ data: jobMatchRows })
        : Promise.resolve(),
      keywordMatchRows.length > 0
        ? prisma.keywordMatch.createMany({ data: keywordMatchRows })
        : Promise.resolve(),
      recommendations.length > 0
        ? prisma.recommendation.createMany({
            data: recommendations.map((rec) => ({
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
            })),
          })
        : Promise.resolve(),
      recordUsage(auth.user.id, 'JD_ANALYSIS', analysis.id),
    ]);

    return NextResponse.json({ analysisId: analysis.id });
  } catch (err) {
    console.error('Analysis error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to run ATS analysis.' },
      { status: 500 }
    );
  }
}
