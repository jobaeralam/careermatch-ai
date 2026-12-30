import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { recordUsage } from '@/lib/quota';
import {
  DEFAULT_SCORING_WEIGHTS,
  ParsedJobDescriptionSchema,
  ParsedResumeSchema,
  ScoringWeightsSchema,
} from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import { runDeterministicATSAnalysis } from '@/services/ats-scoring-service';
import { runFactualResumeOptimization } from '@/services/resume-optimizer-service';
import { createResumeVersionSnapshot } from '@/services/resume-version-helper';
import { generatePersonalizedRecommendations } from '@/services/recommendation-service';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const candidateSuppliedEvidenceText = String(body.additionalEvidence || '').trim();

  const prisma = await getDb();
  const analysis = await prisma.resumeAnalysis.findFirst({
    where: { id, userId: auth.user.id },
    include: {
      resume: true,
      jobDescription: { include: { requirements: true } },
      recommendations: true,
    },
  });

  if (!analysis) {
    return NextResponse.json({ error: 'Analysis not found' }, { status: 404 });
  }

  const sourceResume = ParsedResumeSchema.parse(
    safeJsonParse(analysis.resume.verifiedDataJson, {})
  );
  const parsedJd = ParsedJobDescriptionSchema.parse(
    safeJsonParse(analysis.jobDescription.parsedDataJson, {})
  );
  const weights = ScoringWeightsSchema.parse(
    safeJsonParse(analysis.weightsConfigJson, DEFAULT_SCORING_WEIGHTS)
  );

  const dbReqs = analysis.jobDescription.requirements.map((r) => ({
    category: r.category as never,
    requirementType: r.requirementType as never,
    text: r.text,
    normalizedKey: r.normalizedKey,
    importanceWeight: r.importanceWeight,
    frequency: r.frequency,
    minYears: r.minYears,
  }));

  const beforeAts = runDeterministicATSAnalysis({
    resume: sourceResume,
    jd: parsedJd,
    jdRawText: analysis.jobDescription.rawText,
    requirements: dbReqs,
    customWeights: weights,
  });

  // Combine any user-edited/accepted factual evidence from recommendations
  const acceptedUserEdits = analysis.recommendations
    .filter((r) => r.status === 'ACCEPTED' || r.status === 'EDITED')
    .map((r) => r.userEditedContent || '')
    .filter(Boolean)
    .join('\n');

  const combinedEvidence = [candidateSuppliedEvidenceText, acceptedUserEdits]
    .filter(Boolean)
    .join('\n');

  const optimization = await runFactualResumeOptimization({
    userId: auth.user.id,
    userHasAiConsent: Boolean(auth.user.aiConsentAcceptedAt),
    sourceResume,
    sourceRawText: analysis.resume.rawText,
    jd: parsedJd,
    ats: beforeAts,
    candidateSuppliedEvidenceText: combinedEvidence,
  });

  // Create a NEW derived resume document (or new version) WITHOUT overwriting the original source resume!
  const derivedResume = await prisma.resume.create({
    data: {
      userId: auth.user.id,
      sourceResumeId: analysis.resume.id,
      title: `${analysis.resume.title} — Optimized for ${analysis.jobDescription.title}`.slice(
        0,
        120
      ),
      isOriginal: false,
      rawText: analysis.resume.rawText,
      parsedDataJson: analysis.resume.parsedDataJson,
      verifiedDataJson: JSON.stringify(optimization.optimizedResume),
    },
  });

  const optimizedVersion = await createResumeVersionSnapshot({
    resumeId: derivedResume.id,
    label: `Job-Optimized (${analysis.jobDescription.title})`,
    parsedData: optimization.optimizedResume,
    changeDiff: optimization.changes,
  });

  // Run full deterministic analysis again on the optimized resume for honest Before/After comparison!
  const afterAts = runDeterministicATSAnalysis({
    resume: optimization.optimizedResume,
    jd: parsedJd,
    jdRawText: analysis.jobDescription.rawText,
    requirements: dbReqs,
    customWeights: weights,
  });

  const afterRecs = generatePersonalizedRecommendations({
    resume: optimization.optimizedResume,
    jd: parsedJd,
    ats: afterAts,
  });

  const newAnalysis = await prisma.resumeAnalysis.create({
    data: {
      userId: auth.user.id,
      resumeId: derivedResume.id,
      resumeVersionId: optimizedVersion.id,
      jobDescriptionId: analysis.jobDescription.id,
      parentAnalysisId: analysis.id,
      status: 'COMPLETED',
      beforeScore: beforeAts.overallScore,
      overallScore: afterAts.overallScore,
      weightsConfigJson: JSON.stringify(afterAts.weightsUsed),
      technicalScore: afterAts.subScores.technicalScore,
      experienceScore: afterAts.subScores.experienceScore,
      educationScore: afterAts.subScores.educationScore,
      certificationScore: afterAts.subScores.certificationScore,
      responsibilityScore: afterAts.subScores.responsibilityScore,
      keywordScore: afterAts.subScores.keywordScore,
      industryScore: afterAts.subScores.industryScore,
      mandatoryMissingWarning: afterAts.mandatoryMissingWarning,
      missingMandatoryJson: JSON.stringify(afterAts.missingMandatoryItems),
      experienceBreakdownJson: JSON.stringify(afterAts.experienceComparison),
      educationBreakdownJson: JSON.stringify(afterAts.educationCertComparison),
      summaryNotes: `Optimized from ${Math.round(beforeAts.overallScore)}/100 to ${Math.round(
        afterAts.overallScore
      )}/100 with ${optimization.changes.length} verified factual improvements.`,
    },
  });

  const uniqueAfterKws = Array.from(
    new Map(
      afterAts.keywordEvaluations.map((kw) => [
        kw.keyword.toLowerCase(),
        {
          normalizedText: kw.keyword.toLowerCase(),
          displayText: kw.keyword,
          category: kw.category,
        },
      ])
    ).values()
  );

  if (uniqueAfterKws.length > 0) {
    await prisma.keyword.createMany({
      data: uniqueAfterKws,
      skipDuplicates: true,
    });
  }

  const afterKwRecords =
    uniqueAfterKws.length > 0
      ? await prisma.keyword.findMany({
          where: {
            normalizedText: { in: uniqueAfterKws.map((k) => k.normalizedText) },
          },
          select: { id: true, normalizedText: true },
        })
      : [];
  const afterKwIdByNorm = new Map(afterKwRecords.map((k) => [k.normalizedText, k.id]));

  const afterKwMatchRows = afterAts.keywordEvaluations
    .map((kw) => {
      const kwId = afterKwIdByNorm.get(kw.keyword.toLowerCase());
      if (!kwId) return null;
      return {
        analysisId: newAnalysis.id,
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
    afterKwMatchRows.length > 0
      ? prisma.keywordMatch.createMany({ data: afterKwMatchRows })
      : Promise.resolve(),
    afterRecs.length > 0
      ? prisma.recommendation.createMany({
          data: afterRecs.map((rec) => ({
            analysisId: newAnalysis.id,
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
    recordUsage(auth.user.id, 'AI_OPTIMIZE', newAnalysis.id),
  ]);

  return NextResponse.json({
    optimizedAnalysisId: newAnalysis.id,
    optimizedResumeId: derivedResume.id,
    optimizedVersionId: optimizedVersion.id,
    beforeScore: beforeAts.overallScore,
    afterScore: afterAts.overallScore,
    changes: optimization.changes,
    blockedFabrications: optimization.blockedFabrications,
  });
}
