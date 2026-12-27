import {
  DEFAULT_SCORING_WEIGHTS,
  type EducationCertComparison,
  type ExperienceComparisonItem,
  type ExtractedRequirement,
  type ParsedJobDescriptionData,
  type ParsedResumeData,
  type ScoringWeights,
} from '@/types/domain';
import {
  ADJACENT_SKILL_MAP,
  SKILL_LEXICON,
  matchLexiconInText,
} from '@/services/skill-lexicon';

export interface RequirementEvaluation {
  requirementIndex: number;
  requirementText: string;
  category: string;
  requirementType: string;
  importanceWeight: number;
  matchStatus: 'STRONG' | 'PARTIAL' | 'WEAK' | 'MISSING';
  scoreRatio: number;
  resumeEvidence: string | null;
  explanation: string;
  transferableSkillNote: string | null;
}

export interface KeywordEvaluation {
  keyword: string;
  category: string;
  classification: 'MATCHED' | 'PARTIAL' | 'MISSING' | 'ADDITIONAL_RESUME';
  importance: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  jdContext: string | null;
  resumeEvidence: string | null;
  whyItMatters: string;
  hasSupportingExp: boolean;
  honestRecommendation: string;
  learningPath: string | null;
}

export interface DeterministicATSResult {
  overallScore: number;
  weightsUsed: ScoringWeights;
  subScores: {
    technicalScore: number;
    experienceScore: number;
    educationScore: number;
    certificationScore: number;
    responsibilityScore: number;
    keywordScore: number;
    industryScore: number;
  };
  mandatoryMissingWarning: boolean;
  missingMandatoryItems: string[];
  requirementEvaluations: RequirementEvaluation[];
  keywordEvaluations: KeywordEvaluation[];
  experienceComparison: ExperienceComparisonItem[];
  educationCertComparison: EducationCertComparison;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your',
  'our', 'you', 'are', 'able', 'work', 'working', 'team', 'role', 'years',
  'year', 'experience', 'using', 'into', 'across', 'within', 'strong', 'good',
  'ability', 'skills', 'knowledge', 'including', 'such', 'other', 'must',
]);

function tokenizeSignificantWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#./ -]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[./-]+|[./-]+$/g, ''))
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function buildResumeCorpus(resume: ParsedResumeData): {
  fullTextLower: string;
  allSkillsLower: Set<string>;
  evidenceSnippets: string[];
} {
  const snippets: string[] = [];
  if (resume.headline) snippets.push(`Headline: ${resume.headline}`);
  if (resume.professionalSummary) snippets.push(`Summary: ${resume.professionalSummary}`);
  if (resume.technicalSkills.length > 0) {
    snippets.push(`Technical Skills: ${resume.technicalSkills.join(', ')}`);
  }
  if (resume.softSkills.length > 0) {
    snippets.push(`Core Competencies: ${resume.softSkills.join(', ')}`);
  }
  for (const exp of resume.workExperience) {
    snippets.push(`Role: ${exp.jobTitle} at ${exp.company} (${exp.startDate}–${exp.endDate})`);
    for (const r of [...exp.responsibilities, ...exp.achievements]) {
      snippets.push(`${exp.jobTitle} (${exp.company}): ${r}`);
    }
  }
  for (const proj of resume.projects) {
    snippets.push(`Project ${proj.name}: ${proj.description} [${proj.technologies.join(', ')}]`);
  }
  for (const edu of resume.education) {
    snippets.push(`Education: ${edu.degree} — ${edu.institution}`);
  }
  for (const cert of resume.certifications) {
    snippets.push(`Certification: ${cert.name} (${cert.issuer})`);
  }

  const fullText = snippets.join('\n');
  const lexMatches = matchLexiconInText(fullText);

  const skillSet = new Set<string>();
  for (const s of [...resume.technicalSkills, ...resume.softSkills, ...resume.coreCompetencies]) {
    skillSet.add(s.toLowerCase());
  }
  for (const m of lexMatches) {
    skillSet.add(m.entry.canonical.toLowerCase());
    for (const alias of m.entry.aliases) skillSet.add(alias.toLowerCase());
  }

  return {
    fullTextLower: fullText.toLowerCase(),
    allSkillsLower: skillSet,
    evidenceSnippets: snippets,
  };
}

function locateBestEvidenceSnippet(term: string, snippets: string[]): string | null {
  const lowerTerm = term.toLowerCase();
  const lexiconEntry = SKILL_LEXICON.find(
    (e) => e.canonical.toLowerCase() === lowerTerm || e.aliases.includes(lowerTerm)
  );
  const probes = lexiconEntry ? [lexiconEntry.canonical.toLowerCase(), ...lexiconEntry.aliases] : [lowerTerm];

  for (const snippet of snippets) {
    const sLow = snippet.toLowerCase();
    for (const p of probes) {
      const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, 'i').test(sLow)) {
        return snippet.slice(0, 220);
      }
    }
  }
  return null;
}

function findAdjacentSkillEvidence(
  canonicalSkill: string,
  allSkillsLower: Set<string>,
  snippets: string[]
): { adjacentName: string; evidence: string } | null {
  const neighbors = ADJACENT_SKILL_MAP[canonicalSkill] || [];
  for (const adj of neighbors) {
    if (allSkillsLower.has(adj.toLowerCase())) {
      const ev = locateBestEvidenceSnippet(adj, snippets) || `Listed skill: ${adj}`;
      return { adjacentName: adj, evidence: ev };
    }
  }
  return null;
}

function evaluateEducationLevel(text: string): number {
  const low = text.toLowerCase();
  if (/\b(ph\.?d|doctorate)\b/.test(low)) return 4;
  if (/\b(master|m\.?sc|m\.?b\.?a|m\.?a|postgraduate)\b/.test(low)) return 3;
  if (/\b(bachelor|b\.?sc|b\.?a|b\.?eng|undergraduate|4-year degree|university degree|degree)\b/.test(low)) return 2;
  if (/\b(associate|diploma|higher secondary)\b/.test(low)) return 1;
  return 0;
}

function buildSpecificPartialRecommendation(keyword: string, adjacentName: string): string {
  if (keyword === 'Advanced Excel') {
    return 'If you have experience with PivotTables, XLOOKUP, Power Query or advanced formulas, add specific examples to your skills or experience section.';
  }
  return `Your resume demonstrates related experience in ${adjacentName}. If you have genuinely used ${keyword} in projects or daily work, name ${keyword} explicitly alongside a concrete deliverable—never claim it if unused.`;
}

export function runDeterministicATSAnalysis(params: {
  resume: ParsedResumeData;
  jd: ParsedJobDescriptionData;
  jdRawText: string;
  requirements?: ExtractedRequirement[];
  customWeights?: Partial<ScoringWeights>;
}): DeterministicATSResult {
  const weights: ScoringWeights = {
    ...DEFAULT_SCORING_WEIGHTS,
    ...(params.customWeights || {}),
  };

  const corpus = buildResumeCorpus(params.resume);
  const requirements =
    params.requirements && params.requirements.length > 0
      ? params.requirements
      : params.jd.classifiedRequirements;

  const requirementEvaluations: RequirementEvaluation[] = [];
  const missingMandatoryItems: string[] = [];

  for (let idx = 0; idx < requirements.length; idx++) {
    const req = requirements[idx];
    const reqText = req.text;
    let matchStatus: RequirementEvaluation['matchStatus'] = 'MISSING';
    let scoreRatio = 0;
    let resumeEvidence: string | null = null;
    let explanation = '';
    let transferableSkillNote: string | null = null;

    if (req.category === 'EXPERIENCE' || (req.category === 'MANDATORY' && req.minYears)) {
      const targetYears = req.minYears || params.jd.minYearsExperience || 1;
      const candYears = params.resume.estimatedTotalYearsExperience;
      if (candYears >= targetYears) {
        matchStatus = 'STRONG';
        scoreRatio = 1.0;
        resumeEvidence = `${candYears} estimated years of experience across ${params.resume.workExperience.length} role(s)`;
        explanation = `Meets or exceeds the ${targetYears}+ years experience requirement.`;
      } else if (candYears >= targetYears * 0.6 && candYears > 0) {
        matchStatus = 'PARTIAL';
        scoreRatio = 0.6;
        resumeEvidence = `${candYears} years detected vs. ${targetYears}+ years requested`;
        explanation = `Close to required tenure; highlight project depth and measurable ownership to bridge the ${
          targetYears - candYears
        }-year difference.`;
        transferableSkillNote = 'Emphasize high-ownership project deliveries and internships.';
      } else {
        matchStatus = 'MISSING';
        scoreRatio = candYears > 0 ? 0.25 : 0;
        explanation = `Job specifies ${targetYears}+ years, whereas resume shows ${candYears} years.`;
      }
    } else if (req.category === 'EDUCATION') {
      const reqLevel = evaluateEducationLevel(reqText);
      const candEduStrings = params.resume.education.map(
        (e) => `${e.degree} ${e.fieldOfStudy} ${e.institution}`
      );
      const maxCandLevel = candEduStrings.reduce(
        (acc, s) => Math.max(acc, evaluateEducationLevel(s)),
        0
      );

      if (maxCandLevel >= reqLevel && maxCandLevel > 0) {
        matchStatus = 'STRONG';
        scoreRatio = 1.0;
        resumeEvidence = candEduStrings[0] || 'Verified degree';
        explanation = 'Candidate education satisfies required academic level.';
      } else if (maxCandLevel > 0) {
        matchStatus = 'PARTIAL';
        scoreRatio = 0.55;
        resumeEvidence = candEduStrings[0];
        explanation = 'Candidate holds formal education below or adjacent to requested degree tier.';
      } else {
        matchStatus = 'MISSING';
        scoreRatio = 0;
        explanation = 'Required educational credential is not listed on the resume.';
      }
    } else {
      // Technical, Tool, Certification, Soft Skill, Industry, Preferred
      const directEvidence = locateBestEvidenceSnippet(reqText, corpus.evidenceSnippets);
      if (directEvidence || corpus.allSkillsLower.has(reqText.toLowerCase())) {
        matchStatus = 'STRONG';
        scoreRatio = 1.0;
        resumeEvidence = directEvidence || `Listed in skills: ${reqText}`;
        explanation = `Directly demonstrated in candidate resume.`;
      } else {
        const adj = findAdjacentSkillEvidence(reqText, corpus.allSkillsLower, corpus.evidenceSnippets);
        if (adj) {
          matchStatus = 'PARTIAL';
          scoreRatio = 0.55;
          resumeEvidence = adj.evidence;
          explanation = `Partially supported via related skill (${adj.adjacentName}).`;
          transferableSkillNote = `Transferable foundation from ${adj.adjacentName}.`;
        } else {
          // Token overlap check for multi-word phrases
          const reqTokens = tokenizeSignificantWords(reqText);
          const matchedTokens = reqTokens.filter((t) => corpus.fullTextLower.includes(t));
          const overlap = reqTokens.length > 0 ? matchedTokens.length / reqTokens.length : 0;
          if (overlap >= 0.65) {
            matchStatus = 'STRONG';
            scoreRatio = 0.9;
            resumeEvidence = `Matched concepts: ${matchedTokens.join(', ')}`;
            explanation = 'Strong conceptual alignment found in work history.';
          } else if (overlap >= 0.35) {
            matchStatus = 'WEAK';
            scoreRatio = 0.3;
            resumeEvidence = `Partial terms: ${matchedTokens.join(', ')}`;
            explanation = 'Weak/indirect mention; needs clearer factual context if applicable.';
          } else {
            matchStatus = 'MISSING';
            scoreRatio = 0;
            explanation = `No supporting evidence for "${reqText}" found in resume.`;
          }
        }
      }
    }

    const isMandatory =
      req.category === 'MANDATORY' ||
      (req.requirementType === 'EXPLICIT_REQUIRED' && req.importanceWeight >= 8.5) ||
      (req.requirementType === 'REPEATED_EMPHASIZED' && req.importanceWeight >= 8.5);

    if (isMandatory && matchStatus === 'MISSING') {
      missingMandatoryItems.push(reqText);
    }

    requirementEvaluations.push({
      requirementIndex: idx,
      requirementText: reqText,
      category: req.category,
      requirementType: req.requirementType,
      importanceWeight: req.importanceWeight,
      matchStatus,
      scoreRatio,
      resumeEvidence,
      explanation,
      transferableSkillNote,
    });
  }

  // Keyword Gap Evaluations (Matched, Partial, Missing, Additional Resume)
  const jdLexicon = matchLexiconInText(params.jdRawText);
  const keywordEvaluations: KeywordEvaluation[] = [];
  const seenKeywords = new Set<string>();

  for (const hit of jdLexicon) {
    const kw = hit.entry.canonical;
    seenKeywords.add(kw.toLowerCase());

    const importance: KeywordEvaluation['importance'] =
      hit.count >= 3 ? 'CRITICAL' : hit.count === 2 ? 'HIGH' : 'MEDIUM';

    const directEv = locateBestEvidenceSnippet(kw, corpus.evidenceSnippets);
    if (directEv || corpus.allSkillsLower.has(kw.toLowerCase())) {
      keywordEvaluations.push({
        keyword: kw,
        category: hit.entry.category,
        classification: 'MATCHED',
        importance,
        jdContext: `Mentioned ${hit.count}x in job description`,
        resumeEvidence: directEv || `Present in skills section`,
        whyItMatters: `Core ${hit.entry.category.toLowerCase().replace('_', ' ')} term screened by ATS filters.`,
        hasSupportingExp: true,
        honestRecommendation: `Keep "${kw}" prominent in both Technical Skills and relevant Experience bullets.`,
        learningPath: null,
      });
    } else {
      const adj = findAdjacentSkillEvidence(kw, corpus.allSkillsLower, corpus.evidenceSnippets);
      if (adj) {
        keywordEvaluations.push({
          keyword: kw,
          category: hit.entry.category,
          classification: 'PARTIAL',
          importance,
          jdContext: `Mentioned ${hit.count}x in job description`,
          resumeEvidence: adj.evidence,
          whyItMatters: `Recruiters filter specifically for "${kw}" even when candidates list "${adj.adjacentName}".`,
          hasSupportingExp: true,
          honestRecommendation: buildSpecificPartialRecommendation(kw, adj.adjacentName),
          learningPath: hit.entry.learningPath || null,
        });
      } else {
        keywordEvaluations.push({
          keyword: kw,
          category: hit.entry.category,
          classification: 'MISSING',
          importance,
          jdContext: `Mentioned ${hit.count}x in job description`,
          resumeEvidence: null,
          whyItMatters:
            importance === 'CRITICAL'
              ? `"${kw}" is repeatedly emphasized as a core job requirement.`
              : `"${kw}" improves domain alignment for ${params.jd.jobTitle}.`,
          hasSupportingExp: false,
          honestRecommendation: `Do NOT add "${kw}" unless you genuinely have experience with it. If you used it in an unlisted project or coursework, add that factual project; otherwise follow the upskilling path.`,
          learningPath:
            hit.entry.learningPath ||
            `Build a hands-on portfolio mini-project demonstrating ${kw} fundamentals before claiming proficiency.`,
        });
      }
    }
  }

  // Additional candidate keywords present in resume that are not in JD
  for (const candSkill of params.resume.technicalSkills.slice(0, 18)) {
    if (!seenKeywords.has(candSkill.toLowerCase())) {
      keywordEvaluations.push({
        keyword: candSkill,
        category: 'TECHNICAL',
        classification: 'ADDITIONAL_RESUME',
        importance: 'LOW',
        jdContext: null,
        resumeEvidence: `Verified on candidate resume`,
        whyItMatters: 'Complementary strength that adds breadth during hiring manager review.',
        hasSupportingExp: true,
        honestRecommendation: 'Retain in Technical Skills without crowding out primary job-matched skills.',
        learningPath: null,
      });
    }
  }

  // Experience Match Matrix (Section 11)
  const jdRespWords = new Set(
    tokenizeSignificantWords(
      [params.jd.jobTitle, ...params.jd.responsibilities, ...params.jd.requiredSkills].join(' ')
    )
  );
  const experienceComparison: ExperienceComparisonItem[] = params.resume.workExperience.map(
    (role) => {
      const roleBullets = [...role.responsibilities, ...role.achievements];
      const roleText = `${role.jobTitle} ${roleBullets.join(' ')}`;
      const roleWords = tokenizeSignificantWords(roleText);
      const overlapWords = Array.from(new Set(roleWords.filter((w) => jdRespWords.has(w))));
      const roleLex = matchLexiconInText(roleText).map((m) => m.entry.canonical);
      const matchedSkills = roleLex.filter((s) => seenKeywords.has(s.toLowerCase()));
      const transferable = roleLex.filter((s) => !seenKeywords.has(s.toLowerCase())).slice(0, 5);

      const titleOverlap = tokenizeSignificantWords(role.jobTitle).some((w) =>
        params.jd.jobTitle.toLowerCase().includes(w)
      );

      const rawRel = Math.min(
        100,
        (titleOverlap ? 35 : 10) +
          Math.min(40, matchedSkills.length * 12) +
          Math.min(35, overlapWords.length * 4)
      );

      const matchLevel: ExperienceComparisonItem['matchLevel'] =
        rawRel >= 70 ? 'STRONG' : rawRel >= 42 ? 'PARTIAL' : 'WEAK';

      const matchedResponsibilities = roleBullets
        .filter((b) => tokenizeSignificantWords(b).some((w) => jdRespWords.has(w)))
        .slice(0, 3);

      return {
        roleTitle: role.jobTitle,
        company: role.company,
        durationLabel: [role.startDate, role.endDate].filter(Boolean).join(' – ') || 'Dates unspecified',
        matchLevel,
        relevanceScore: rawRel,
        matchedResponsibilities,
        matchedSkills,
        transferableSkills:
          transferable.length > 0
            ? transferable
            : ['Cross-functional delivery', 'Process execution'],
        explanation:
          matchLevel === 'STRONG'
            ? `High alignment in title/domain and ${matchedSkills.length} target skills demonstrated.`
            : matchLevel === 'PARTIAL'
            ? `Demonstrates relevant transferable execution; reframe bullets around ${params.jd.jobTitle} deliverables.`
            : `Different primary focus; keep concise and highlight transferable problem-solving.`,
      };
    }
  );

  if (experienceComparison.length === 0) {
    experienceComparison.push({
      roleTitle: 'No Formal Work Experience Detected',
      company: '—',
      durationLabel: '—',
      matchLevel: 'MISSING',
      relevanceScore: 0,
      matchedResponsibilities: [],
      matchedSkills: [],
      transferableSkills: params.resume.projects.map((p) => p.name),
      explanation:
        'No work experience entries were extracted. Highlight internships, academic projects, or volunteer leadership.',
    });
  }

  // Education & Certification Matrix (Section 12)
  const candEduList = params.resume.education.map(
    (e) => `${e.degree}${e.institution ? ` — ${e.institution}` : ''}`
  );
  const candCertList = params.resume.certifications.map((c) => c.name);
  const candCertLower = candCertList.join(' | ').toLowerCase();

  const mandatoryCerts: string[] = [];
  const preferredCerts: string[] = [];
  for (const r of requirements.filter((x) => x.category === 'CERTIFICATION')) {
    if (r.requirementType === 'PREFERRED' || r.requirementType === 'OPTIONAL') {
      preferredCerts.push(r.text);
    } else {
      mandatoryCerts.push(r.text);
    }
  }
  for (const c of params.jd.certifications) {
    if (!mandatoryCerts.includes(c) && !preferredCerts.includes(c)) {
      preferredCerts.push(c);
    }
  }

  const missingMandatoryCerts = mandatoryCerts.filter(
    (c) => !candCertLower.includes(c.toLowerCase()) && !corpus.fullTextLower.includes(c.toLowerCase())
  );
  const missingPreferredCerts = preferredCerts.filter(
    (c) => !candCertLower.includes(c.toLowerCase()) && !corpus.fullTextLower.includes(c.toLowerCase())
  );

  const eduReqs = params.jd.educationalRequirements;
  let eduMatchLevel: EducationCertComparison['educationMatchLevel'] = 'NOT_SPECIFIED';
  if (eduReqs.length > 0) {
    const eduEvals = requirementEvaluations.filter((e) => e.category === 'EDUCATION');
    if (eduEvals.some((e) => e.matchStatus === 'STRONG')) eduMatchLevel = 'STRONG';
    else if (eduEvals.some((e) => e.matchStatus === 'PARTIAL')) eduMatchLevel = 'PARTIAL';
    else eduMatchLevel = candEduList.length > 0 ? 'PARTIAL' : 'MISSING';
  }

  const educationCertComparison: EducationCertComparison = {
    requiredEducation: eduReqs,
    candidateEducation: candEduList,
    educationMatchLevel: eduMatchLevel,
    educationNote:
      eduMatchLevel === 'NOT_SPECIFIED'
        ? 'Job description does not mandate a specific academic degree.'
        : eduMatchLevel === 'STRONG'
        ? 'Your academic background meets the stated educational requirements.'
        : eduMatchLevel === 'PARTIAL'
        ? 'Your degree field or tier partially aligns; highlight relevant coursework and practical projects.'
        : 'Required academic qualification is missing from your resume.',
    mandatoryCertifications: mandatoryCerts,
    preferredCertifications: preferredCerts,
    existingCertifications: candCertList,
    missingMandatoryCertifications: missingMandatoryCerts,
    missingPreferredCertifications: missingPreferredCerts,
    certificationRecommendations: [...missingMandatoryCerts, ...missingPreferredCerts].map(
      (c) =>
        `Consider pursuing ${c} if required for long-term career progression—never list an uncompleted certification unless clearly marked "In Progress (Expected YYYY)" when genuinely enrolled.`
    ),
  };

  // Deterministic Weighted Sub-Scores (0–100)
  const calcWeightedCategoryScore = (
    filterFn: (e: RequirementEvaluation) => boolean,
    defaultWhenUnlisted: number
  ): number => {
    const subset = requirementEvaluations.filter(filterFn);
    if (subset.length === 0) return defaultWhenUnlisted;
    const totalWeight = subset.reduce((acc, item) => acc + item.importanceWeight, 0);
    if (totalWeight === 0) return defaultWhenUnlisted;
    const earned = subset.reduce(
      (acc, item) => acc + item.importanceWeight * item.scoreRatio,
      0
    );
    return Math.round((earned / totalWeight) * 100);
  };

  const technicalScore = calcWeightedCategoryScore(
    (e) =>
      (e.category === 'TECHNICAL' || e.category === 'TOOL') &&
      e.requirementType !== 'PREFERRED' &&
      e.requirementType !== 'OPTIONAL',
    80
  );

  const preferredScore = calcWeightedCategoryScore(
    (e) =>
      e.category === 'PREFERRED' ||
      e.requirementType === 'PREFERRED' ||
      e.requirementType === 'OPTIONAL',
    85
  );

  // Experience score blends years requirement + role relevance
  const expReqScore = calcWeightedCategoryScore(
    (e) => e.category === 'EXPERIENCE' || e.category === 'MANDATORY',
    75
  );
  const bestRoleScore = Math.max(
    ...experienceComparison.map((r) => r.relevanceScore),
    0
  );
  const experienceScore =
    params.resume.workExperience.length === 0
      ? Math.min(25, expReqScore)
      : Math.round(expReqScore * 0.55 + bestRoleScore * 0.45);

  const educationScore =
    eduReqs.length === 0
      ? 100
      : calcWeightedCategoryScore((e) => e.category === 'EDUCATION', 100);

  const certificationScore =
    mandatoryCerts.length + preferredCerts.length === 0
      ? 100
      : calcWeightedCategoryScore((e) => e.category === 'CERTIFICATION', 100);

  // Responsibility alignment score
  let responsibilityScore = 75;
  if (params.jd.responsibilities.length > 0) {
    let totalRespScore = 0;
    for (const resp of params.jd.responsibilities) {
      const tokens = tokenizeSignificantWords(resp);
      if (tokens.length === 0) {
        totalRespScore += 1;
        continue;
      }
      const hits = tokens.filter((t) => corpus.fullTextLower.includes(t)).length;
      const ratio = Math.min(1, hits / Math.max(2, Math.ceil(tokens.length * 0.55)));
      totalRespScore += ratio;
    }
    responsibilityScore = Math.round((totalRespScore / params.jd.responsibilities.length) * 100);
  }

  // Keyword match score
  const targetKws = keywordEvaluations.filter(
    (k) => k.classification !== 'ADDITIONAL_RESUME'
  );
  let keywordScore = 80;
  if (targetKws.length > 0) {
    const kwPoints = targetKws.reduce((acc, k) => {
      const w = k.importance === 'CRITICAL' ? 3 : k.importance === 'HIGH' ? 2 : 1;
      const mult =
        k.classification === 'MATCHED' ? 1 : k.classification === 'PARTIAL' ? 0.5 : 0;
      return acc + w * mult;
    }, 0);
    const kwMax = targetKws.reduce(
      (acc, k) => acc + (k.importance === 'CRITICAL' ? 3 : k.importance === 'HIGH' ? 2 : 1),
      0
    );
    keywordScore = kwMax > 0 ? Math.round((kwPoints / kwMax) * 100) : 80;
  }

  const industryScore = calcWeightedCategoryScore(
    (e) => e.category === 'INDUSTRY' || e.category === 'SOFT_SKILL',
    Math.round((experienceScore + responsibilityScore) / 2)
  );

  const eduAndCertCombined =
    mandatoryCerts.length + preferredCerts.length > 0 && eduReqs.length > 0
      ? Math.round(educationScore * 0.6 + certificationScore * 0.4)
      : eduReqs.length > 0
      ? educationScore
      : certificationScore;

  // Overall deterministic weighted score
  const weightSum =
    weights.requiredTechnicalSkills +
    weights.relevantExperience +
    weights.responsibilitiesAndAchievements +
    weights.educationAndCertifications +
    weights.preferredSkills +
    weights.jobSpecificKeywords;

  const safeDivisor = weightSum > 0 ? weightSum : 100;
  let overallScore = Math.round(
    (technicalScore * weights.requiredTechnicalSkills +
      experienceScore * weights.relevantExperience +
      responsibilityScore * weights.responsibilitiesAndAchievements +
      eduAndCertCombined * weights.educationAndCertifications +
      preferredScore * weights.preferredSkills +
      keywordScore * weights.jobSpecificKeywords) /
      safeDivisor
  );

  // Strict 100% Cap Guardrail: 100 is ONLY possible if zero requirements or keywords are partial/missing
  const hasAnyGap =
    requirementEvaluations.some((r) => r.scoreRatio < 1) ||
    targetKws.some((k) => k.classification !== 'MATCHED');
  if (hasAnyGap && overallScore >= 100) {
    overallScore = 99;
  }
  if (missingMandatoryItems.length > 0 && overallScore > 85) {
    overallScore = 85;
  }

  return {
    overallScore: Math.max(0, Math.min(100, overallScore)),
    weightsUsed: weights,
    subScores: {
      technicalScore,
      experienceScore,
      educationScore,
      certificationScore,
      responsibilityScore,
      keywordScore,
      industryScore,
    },
    mandatoryMissingWarning: missingMandatoryItems.length > 0,
    missingMandatoryItems: Array.from(new Set(missingMandatoryItems)),
    requirementEvaluations,
    keywordEvaluations,
    experienceComparison,
    educationCertComparison,
  };
}
