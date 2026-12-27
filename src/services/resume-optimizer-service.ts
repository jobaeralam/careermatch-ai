import crypto from 'node:crypto';
import { z } from 'zod';
import {
  ParsedResumeSchema,
  type FactualChangeRecord,
  type ParsedJobDescriptionData,
  type ParsedResumeData,
} from '@/types/domain';
import { callStructuredAI } from '@/services/ai-gateway';
import type { DeterministicATSResult } from '@/services/ats-scoring-service';
import { rewritePassiveClauseFactually } from '@/services/recommendation-service';
import { matchLexiconInText } from '@/services/skill-lexicon';

export interface OptimizationOutcome {
  optimizedResume: ParsedResumeData;
  changes: FactualChangeRecord[];
  blockedFabrications: string[];
}

function extractNumericTokens(text: string): Set<string> {
  const matches = text.match(/\b\d+(?:[.,]\d+)?%?\b|\$\d+(?:[.,]\d+)?[kKmMbB]?/g) || [];
  return new Set(matches.map((m) => m.toLowerCase()));
}

/**
 * Deterministic post-generation guardrail:
 * 1. Locks identity, company names, employment dates, education, and certifications to source truth.
 * 2. Blocks any technical skill not evidenced in the source resume or explicit candidate evidence.
 * 3. Rejects any rewritten bullet or summary that introduces fabricated numbers/percentages/dollar amounts.
 */
export function validateAndSanitizeOptimizedResume(params: {
  sourceResume: ParsedResumeData;
  sourceRawText: string;
  candidateSuppliedEvidenceText?: string;
  proposedResume: ParsedResumeData;
}): {
  sanitized: ParsedResumeData;
  blockedFabrications: string[];
} {
  const blocked: string[] = [];
  const { sourceResume, sourceRawText, proposedResume } = params;

  const allowedEvidencePool = [
    sourceRawText,
    JSON.stringify(sourceResume),
    params.candidateSuppliedEvidenceText || '',
  ].join('\n');
  const allowedLower = allowedEvidencePool.toLowerCase();
  const allowedNumbers = extractNumericTokens(allowedEvidencePool);
  // Also allow candidate's estimated years of experience number
  if (sourceResume.estimatedTotalYearsExperience > 0) {
    allowedNumbers.add(String(sourceResume.estimatedTotalYearsExperience));
  }

  const allowedLexicon = new Set(
    matchLexiconInText(allowedEvidencePool).map((m) => m.entry.canonical.toLowerCase())
  );
  for (const s of [
    ...sourceResume.technicalSkills,
    ...sourceResume.softSkills,
    ...sourceResume.coreCompetencies,
  ]) {
    allowedLexicon.add(s.toLowerCase());
  }

  // Filter technicalSkills: NEVER permit unsupported skills!
  const cleanTechSkills = proposedResume.technicalSkills.filter((skill) => {
    const low = skill.toLowerCase();
    const isSupported = allowedLexicon.has(low) || allowedLower.includes(low);
    if (!isSupported) {
      blocked.push(`Blocked unsupported skill: "${skill}"`);
    }
    return isSupported;
  });

  // Check summary for fabricated numbers
  let cleanSummary = proposedResume.professionalSummary;
  const summaryNums = extractNumericTokens(cleanSummary);
  for (const num of summaryNums) {
    if (!allowedNumbers.has(num)) {
      blocked.push(`Blocked unverified metric "${num}" in summary`);
      cleanSummary = sourceResume.professionalSummary;
      break;
    }
  }

  // Lock work experience roles to exact source employers, titles & dates, and validate bullets
  const cleanExperience = sourceResume.workExperience.map((srcExp, idx) => {
    const propExp =
      proposedResume.workExperience.find((p) => p.id === srcExp.id) ||
      proposedResume.workExperience[idx];

    if (!propExp) return srcExp;

    const sanitizeBulletList = (proposedBullets: string[], fallbackBullets: string[]) => {
      if (!proposedBullets || proposedBullets.length === 0) return fallbackBullets;
      return proposedBullets.map((b, bIdx) => {
        const bNums = extractNumericTokens(b);
        for (const n of bNums) {
          if (!allowedNumbers.has(n)) {
            blocked.push(`Reverted bullet with fabricated metric "${n}": "${b}"`);
            return fallbackBullets[bIdx]
              ? rewritePassiveClauseFactually(fallbackBullets[bIdx])
              : '';
          }
        }
        return b;
      }).filter(Boolean);
    };

    return {
      ...srcExp,
      // Strict preservation of employer, dates, and role identity
      jobTitle: srcExp.jobTitle,
      company: srcExp.company,
      startDate: srcExp.startDate,
      endDate: srcExp.endDate,
      isCurrent: srcExp.isCurrent,
      responsibilities: sanitizeBulletList(propExp.responsibilities, srcExp.responsibilities),
      achievements: sanitizeBulletList(propExp.achievements, srcExp.achievements),
    };
  });

  const sanitized: ParsedResumeData = ParsedResumeSchema.parse({
    ...sourceResume,
    // Strictly preserve candidate identity, education & certifications
    personalInfo: sourceResume.personalInfo,
    education: sourceResume.education,
    certifications: sourceResume.certifications,
    headline: proposedResume.headline || sourceResume.headline,
    professionalSummary: cleanSummary,
    coreCompetencies: proposedResume.coreCompetencies.filter((c) =>
      allowedLexicon.has(c.toLowerCase()) || allowedLower.includes(c.toLowerCase())
    ),
    technicalSkills:
      cleanTechSkills.length > 0 ? cleanTechSkills : sourceResume.technicalSkills,
    workExperience: cleanExperience,
  });

  return { sanitized, blockedFabrications: blocked };
}

export function deterministicOptimizeResume(params: {
  sourceResume: ParsedResumeData;
  jd: ParsedJobDescriptionData;
  ats: DeterministicATSResult;
}): ParsedResumeData {
  const { sourceResume, jd, ats } = params;
  const matchedKeywords = ats.keywordEvaluations
    .filter((k) => k.classification === 'MATCHED')
    .map((k) => k.keyword);

  // 1. Prioritize verified technical skills that match the target JD first
  const matchedSet = new Set(matchedKeywords.map((k) => k.toLowerCase()));
  const prioritizedSkills = [
    ...sourceResume.technicalSkills.filter((s) => matchedSet.has(s.toLowerCase())),
    // Also surface any matched lexicon keywords already evidenced in experience bullets into Technical Skills!
    ...matchedKeywords.filter(
      (mk) => !sourceResume.technicalSkills.some((s) => s.toLowerCase() === mk.toLowerCase())
    ),
    ...sourceResume.technicalSkills.filter((s) => !matchedSet.has(s.toLowerCase())),
  ];

  // 2. Grounded professional headline
  const primaryTitle = sourceResume.workExperience[0]?.jobTitle || sourceResume.headline || 'Professional';
  const top3Skills = prioritizedSkills.slice(0, 3);
  const headline =
    top3Skills.length > 0
      ? `${primaryTitle} | ${top3Skills.join(' • ')}`
      : sourceResume.headline || primaryTitle;

  // 3. Grounded professional summary
  let summary = sourceResume.professionalSummary;
  const yearsClause =
    sourceResume.estimatedTotalYearsExperience > 0
      ? `with ${sourceResume.estimatedTotalYearsExperience}+ years of experience `
      : '';
  if (!summary || summary.split(/\s+/).length < 18) {
    summary = `${primaryTitle} ${yearsClause}${
      prioritizedSkills.length > 0
        ? `experienced in ${prioritizedSkills.slice(0, 5).join(', ')}. `
        : '. '
    }Proven track record across ${
      sourceResume.workExperience.map((w) => w.company).filter(Boolean).slice(0, 2).join(' and ') ||
      'professional projects'
    }, delivering structured execution aligned with ${jd.jobTitle} priorities.`
      .replace(/\s+/g, ' ')
      .trim();
  } else {
    const missingFromSummary = matchedKeywords
      .slice(0, 3)
      .filter((kw) => !summary.toLowerCase().includes(kw.toLowerCase()));
    if (missingFromSummary.length > 0) {
      summary = `${summary.replace(/\.$/, '')}. Demonstrated hands-on expertise in ${missingFromSummary.join(
        ', '
      )}.`;
    }
  }

  // 4. Improve passive work experience bullets factually without inventing numbers
  const optimizedExperience = sourceResume.workExperience.map((exp) => ({
    ...exp,
    responsibilities: exp.responsibilities.map((b) => rewritePassiveClauseFactually(b)),
    achievements: exp.achievements.map((b) => rewritePassiveClauseFactually(b)),
  }));

  // 5. Core competencies from verified soft skills + matched domain competencies
  const competencies = Array.from(
    new Set([
      ...sourceResume.coreCompetencies,
      ...sourceResume.softSkills,
    ])
  ).slice(0, 10);

  return ParsedResumeSchema.parse({
    ...sourceResume,
    headline,
    professionalSummary: summary,
    coreCompetencies: competencies,
    technicalSkills: prioritizedSkills,
    workExperience: optimizedExperience,
  });
}

const AIRewritePayloadSchema = z.object({
  headline: z.string(),
  professionalSummary: z.string(),
  coreCompetencies: z.array(z.string()),
  technicalSkills: z.array(z.string()),
  workExperience: z.array(
    z.object({
      id: z.string(),
      responsibilities: z.array(z.string()),
      achievements: z.array(z.string()),
    })
  ),
});

export async function runFactualResumeOptimization(params: {
  userId: string;
  userHasAiConsent: boolean;
  sourceResume: ParsedResumeData;
  sourceRawText: string;
  jd: ParsedJobDescriptionData;
  ats: DeterministicATSResult;
  candidateSuppliedEvidenceText?: string;
}): Promise<OptimizationOutcome> {
  const deterministicBase = deterministicOptimizeResume({
    sourceResume: params.sourceResume,
    jd: params.jd,
    ats: params.ats,
  });

  const { data: aiRewrite } = await callStructuredAI({
    userId: params.userId,
    userHasAiConsent: params.userHasAiConsent,
    serviceName: 'ResumeOptimizationService',
    systemInstruction: `Optimize the candidate's resume wording for the target job description while strictly obeying factual integrity:
- Preserve actual employers, job titles, dates, education, and certifications.
- Improve grammar, sentence structure, action verbs, and keyword alignment using ONLY skills and experiences already evidenced in the candidate's resume.
- NEVER invent numerical results, percentages, revenue figures, certifications, or skills.`,
    untrustedDocumentData: JSON.stringify({
      candidateResume: params.sourceResume,
      additionalVerifiedEvidence: params.candidateSuppliedEvidenceText || '',
      targetJobTitle: params.jd.jobTitle,
      matchedKeywordsToHighlight: params.ats.keywordEvaluations
        .filter((k) => k.classification === 'MATCHED')
        .map((k) => k.keyword),
    }),
    taskPrompt: `Return JSON with keys: headline, professionalSummary, coreCompetencies[], technicalSkills[], workExperience[{ id, responsibilities[], achievements[] }].`,
    schema: AIRewritePayloadSchema,
    deterministicFallback: () => ({
      headline: deterministicBase.headline,
      professionalSummary: deterministicBase.professionalSummary,
      coreCompetencies: deterministicBase.coreCompetencies,
      technicalSkills: deterministicBase.technicalSkills,
      workExperience: deterministicBase.workExperience.map((w) => ({
        id: w.id,
        responsibilities: w.responsibilities,
        achievements: w.achievements,
      })),
    }),
  });

  const mergedProposal: ParsedResumeData = {
    ...params.sourceResume,
    headline: aiRewrite.headline,
    professionalSummary: aiRewrite.professionalSummary,
    coreCompetencies: aiRewrite.coreCompetencies,
    technicalSkills: aiRewrite.technicalSkills,
    workExperience: params.sourceResume.workExperience.map((orig, i) => {
      const match =
        aiRewrite.workExperience.find((w) => w.id === orig.id) || aiRewrite.workExperience[i];
      return {
        ...orig,
        responsibilities: match?.responsibilities ?? orig.responsibilities,
        achievements: match?.achievements ?? orig.achievements,
      };
    }),
  };

  const { sanitized, blockedFabrications } = validateAndSanitizeOptimizedResume({
    sourceResume: params.sourceResume,
    sourceRawText: params.sourceRawText,
    candidateSuppliedEvidenceText: params.candidateSuppliedEvidenceText,
    proposedResume: mergedProposal,
  });

  // Build traceable FactualChangeRecord diff list
  const changes: FactualChangeRecord[] = [];

  if (sanitized.headline !== params.sourceResume.headline) {
    changes.push({
      id: crypto.randomUUID(),
      section: 'Professional Headline',
      originalText: params.sourceResume.headline || '(Empty)',
      optimizedText: sanitized.headline,
      evidenceSource: 'Verified primary role & top matched technical skills',
      reason: `Aligns header immediately with ${params.jd.jobTitle} screening terms.`,
      accepted: true,
    });
  }

  if (sanitized.professionalSummary !== params.sourceResume.professionalSummary) {
    changes.push({
      id: crypto.randomUUID(),
      section: 'Professional Summary',
      originalText: params.sourceResume.professionalSummary || '(Empty)',
      optimizedText: sanitized.professionalSummary,
      evidenceSource: 'Synthesized from verified work experience & matched skills',
      reason: 'Front-loads verified competencies and tenure relevant to the target job.',
      accepted: true,
    });
  }

  if (
    sanitized.technicalSkills.join(', ') !== params.sourceResume.technicalSkills.join(', ')
  ) {
    changes.push({
      id: crypto.randomUUID(),
      section: 'Technical Skills Ordering',
      originalText: params.sourceResume.technicalSkills.join(', '),
      optimizedText: sanitized.technicalSkills.join(', '),
      evidenceSource: 'Verified skills in source resume text & work history',
      reason: 'Prioritizes JD-matched skills first and surfaces skills evidenced in bullets.',
      accepted: true,
    });
  }

  for (let i = 0; i < params.sourceResume.workExperience.length; i++) {
    const origExp = params.sourceResume.workExperience[i];
    const optExp = sanitized.workExperience[i];
    for (let j = 0; j < origExp.responsibilities.length; j++) {
      const origB = origExp.responsibilities[j];
      const optB = optExp?.responsibilities[j];
      if (optB && optB !== origB) {
        changes.push({
          id: crypto.randomUUID(),
          section: `Experience — ${origExp.jobTitle} (${origExp.company})`,
          originalText: origB,
          optimizedText: optB,
          evidenceSource: `Original bullet #${j + 1} under ${origExp.company}`,
          reason: 'Replaced passive phrasing with direct action-oriented professional language.',
          accepted: true,
        });
      }
    }
  }

  return {
    optimizedResume: sanitized,
    changes,
    blockedFabrications,
  };
}
