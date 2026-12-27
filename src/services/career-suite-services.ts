import { z } from 'zod';
import type { ParsedJobDescriptionData, ParsedResumeData } from '@/types/domain';
import { callStructuredAI } from '@/services/ai-gateway';
import { runDeterministicATSAnalysis } from '@/services/ats-scoring-service';

// ============================================================================
// 1. COVER LETTER SERVICE
// ============================================================================
const CoverLetterSchema = z.object({
  content: z.string(),
  evidenceUsed: z.array(z.string()),
});

export function deterministicGenerateCoverLetter(params: {
  resume: ParsedResumeData;
  jd?: ParsedJobDescriptionData | null;
  companyName: string;
  targetRole: string;
  variant: 'PROFESSIONAL' | 'SHORT';
}): { content: string; evidenceUsed: string[] } {
  const p = params.resume.personalInfo;
  const candidateName = p.fullName || 'Candidate';
  const latestExp = params.resume.workExperience[0];
  const topSkills = params.resume.technicalSkills.slice(0, 5);
  const evidenceUsed: string[] = [];

  if (latestExp) {
    evidenceUsed.push(`Role: ${latestExp.jobTitle} at ${latestExp.company}`);
  }
  if (topSkills.length > 0) {
    evidenceUsed.push(`Verified skills: ${topSkills.join(', ')}`);
  }
  if (params.resume.education[0]) {
    evidenceUsed.push(`Education: ${params.resume.education[0].degree}`);
  }

  const headerBlock = [
    candidateName,
    [p.email, p.phone, p.location, p.linkedin].filter(Boolean).join(' | '),
    new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    '',
    `Hiring Team`,
    params.companyName || 'Hiring Organization',
    '',
    `Dear Hiring Team,`,
  ].join('\n');

  const intro = `I am writing to apply for the ${params.targetRole} position${
    params.companyName ? ` at ${params.companyName}` : ''
  }. ${
    params.resume.estimatedTotalYearsExperience > 0
      ? `With ${params.resume.estimatedTotalYearsExperience}+ years of professional experience`
      : 'Drawing on my practical background'
  }${
    topSkills.length > 0 ? ` in ${topSkills.slice(0, 4).join(', ')}` : ''
  }, I bring verified hands-on execution aligned with the core responsibilities of this role.`;

  const expBullet =
    latestExp?.achievements[0] ||
    latestExp?.responsibilities[0] ||
    params.resume.professionalSummary ||
    'delivering structured, reliable results across technical and collaborative workflows.';

  const bodyPara = latestExp
    ? `In my role as ${latestExp.jobTitle} at ${latestExp.company}, my work centered on ${expBullet.replace(
        /\.$/,
        ''
      )}. ${
        params.jd?.responsibilities[0]
          ? `This experience directly prepares me to contribute to ${params.targetRole} priorities such as ${params.jd.responsibilities[0]
              .toLowerCase()
              .replace(/\.$/, '')}.`
          : 'I focus on clean execution, clear stakeholder communication, and dependable delivery.'
      }`
    : `Through my background${
        params.resume.projects[0] ? `, including my work on ${params.resume.projects[0].name}` : ''
      }, I have applied ${
        topSkills.slice(0, 3).join(', ') || 'structured problem-solving'
      } to deliver practical results.`;

  const closing = `Thank you for reviewing my application and resume. I would welcome the opportunity to discuss how my verified experience can support ${
    params.companyName || 'your team'
  }.\n\nSincerely,\n${candidateName}`;

  if (params.variant === 'SHORT') {
    return {
      content: [headerBlock, '', intro, '', closing].join('\n'),
      evidenceUsed,
    };
  }

  const educationOrSkillsPara =
    params.resume.education[0] || topSkills.length > 0
      ? `Complementing my work history${
          params.resume.education[0]
            ? `, I hold a ${params.resume.education[0].degree}${
                params.resume.education[0].institution
                  ? ` from ${params.resume.education[0].institution}`
                  : ''
              }`
            : ''
        }${
          topSkills.length > 0
            ? ` and maintain working proficiency across ${topSkills.join(', ')}`
            : ''
        }.`
      : '';

  return {
    content: [headerBlock, '', intro, '', bodyPara, ...(educationOrSkillsPara ? ['', educationOrSkillsPara] : []), '', closing].join('\n'),
    evidenceUsed,
  };
}

export async function generateGroundedCoverLetter(params: {
  userId: string;
  userHasAiConsent: boolean;
  resume: ParsedResumeData;
  jd?: ParsedJobDescriptionData | null;
  companyName: string;
  targetRole: string;
  variant: 'PROFESSIONAL' | 'SHORT';
}): Promise<{ content: string; evidenceUsed: string[] }> {
  const { data } = await callStructuredAI({
    userId: params.userId,
    userHasAiConsent: params.userHasAiConsent,
    serviceName: 'CoverLetterService',
    systemInstruction: `Write a ${
      params.variant === 'SHORT' ? 'concise 150-word' : 'professional 260-320 word'
    } cover letter grounded strictly in the candidate's resume and target job description.
NEVER invent personal connections, fake company research/news, or achievements not present in the resume.`,
    untrustedDocumentData: JSON.stringify({
      resume: params.resume,
      jobDescription: params.jd || null,
      companyName: params.companyName,
      targetRole: params.targetRole,
    }),
    taskPrompt: `Return JSON { content: string, evidenceUsed: string[] }.`,
    schema: CoverLetterSchema,
    deterministicFallback: () => deterministicGenerateCoverLetter(params),
  });

  return data;
}

// ============================================================================
// 2. INTERVIEW PREPARATION SERVICE
// ============================================================================
export interface GeneratedInterviewItem {
  category: 'TECHNICAL' | 'BEHAVIORAL' | 'HR' | 'EXPERIENCE_GAP' | 'ASK_EMPLOYER';
  question: string;
  modelAnswerOutline: string;
  evidenceUsed: string;
}

const InterviewListSchema = z.object({
  questions: z.array(
    z.object({
      category: z.enum(['TECHNICAL', 'BEHAVIORAL', 'HR', 'EXPERIENCE_GAP', 'ASK_EMPLOYER']),
      question: z.string(),
      modelAnswerOutline: z.string(),
      evidenceUsed: z.string(),
    })
  ),
});

export function deterministicGenerateInterviewQuestions(params: {
  resume: ParsedResumeData;
  jd: ParsedJobDescriptionData;
  jdRawText: string;
}): GeneratedInterviewItem[] {
  const ats = runDeterministicATSAnalysis({
    resume: params.resume,
    jd: params.jd,
    jdRawText: params.jdRawText,
  });

  const latestRole = params.resume.workExperience[0];
  const matchedTech = ats.keywordEvaluations
    .filter((k) => k.classification === 'MATCHED')
    .map((k) => k.keyword);
  const missingOrPartial = ats.keywordEvaluations.filter(
    (k) => k.classification === 'MISSING' || k.classification === 'PARTIAL'
  );

  const primarySkill = matchedTech[0] || params.jd.requiredSkills[0] || params.resume.technicalSkills[0] || 'core technical tools';
  const secondarySkill = matchedTech[1] || params.jd.requiredSkills[1] || 'system design and quality';

  const items: GeneratedInterviewItem[] = [
    {
      category: 'TECHNICAL',
      question: `Walk us through how you have applied ${primarySkill} in a real production or project environment relevant to ${params.jd.jobTitle}.`,
      modelAnswerOutline: latestRole
        ? `1. Context: Reference your role as ${latestRole.jobTitle} at ${latestRole.company}.\n2. Implementation: Describe your verified work ("${
            latestRole.responsibilities[0] || primarySkill
          }").\n3. Quality & Trade-offs: Explain how you validated correctness and maintained reliability.`
        : `Reference your hands-on work with ${primarySkill} in ${
            params.resume.projects[0]?.name || 'your documented projects'
          }, focusing on architecture decisions and testing.`,
      evidenceUsed: latestRole
        ? `${latestRole.jobTitle} at ${latestRole.company}`
        : `Verified skill: ${primarySkill}`,
    },
    {
      category: 'TECHNICAL',
      question: `How do you approach debugging, performance optimization, or edge-case handling when working with ${secondarySkill}?`,
      modelAnswerOutline: `Outline a systematic diagnostic workflow grounded in your actual experience with ${secondarySkill}—reproducing the issue, inspecting logs/queries, and verifying the fix—without claiming unverified benchmarks.`,
      evidenceUsed: `Resume technical stack (${params.resume.technicalSkills.slice(0, 4).join(', ') || secondarySkill})`,
    },
    {
      category: 'BEHAVIORAL',
      question: `Tell me about a time you coordinated competing priorities or collaborated across stakeholders to deliver a key milestone.`,
      modelAnswerOutline: latestRole
        ? `Use the STAR framework anchored in ${latestRole.company}:\n- Situation & Task: Outline the operational goal during your tenure (${latestRole.startDate}–${latestRole.endDate}).\n- Action: Detail the specific responsibilities you owned.\n- Result: Share the factual outcome delivered without inventing metrics.`
        : `Use the STAR framework anchored in a documented academic, freelance, or volunteer project on your resume.`,
      evidenceUsed: latestRole ? `${latestRole.company} work history` : 'Verified project history',
    },
    {
      category: 'HR',
      question: `What motivates your transition toward ${params.jd.jobTitle}${
        params.jd.companyName ? ` at ${params.jd.companyName}` : ''
      }, and how does it build on your career trajectory?`,
      modelAnswerOutline: `Connect your ${
        params.resume.estimatedTotalYearsExperience > 0
          ? `${params.resume.estimatedTotalYearsExperience}+ years of experience`
          : 'foundational training'
      } and verified strengths (${matchedTech.slice(0, 3).join(', ') || 'core skills'}) directly to the responsibilities listed in the job posting.`,
      evidenceUsed: 'Verified career summary & matched skills',
    },
  ];

  if (missingOrPartial[0]) {
    const gap = missingOrPartial[0];
    items.push({
      category: 'EXPERIENCE_GAP',
      question: `This role uses ${gap.keyword}, which isn't prominently detailed on your resume. How would you ramp up on ${gap.keyword}?`,
      modelAnswerOutline: `1. Be 100% transparent about your current exposure level.\n2. Bridge from adjacent verified strengths (${
        gap.resumeEvidence || params.resume.technicalSkills.slice(0, 2).join(', ') || 'core fundamentals'
      }).\n3. Share a concrete 30-day ramp-up plan (${gap.learningPath || 'official documentation and targeted hands-on prototyping'}).`,
      evidenceUsed: gap.resumeEvidence || 'Honest gap framing from ATS Keyword Analysis',
    });
  }

  items.push({
    category: 'ASK_EMPLOYER',
    question: `What does a successful first 90 days look like for this ${params.jd.jobTitle}, and which technical or operational challenges are highest priority for the team right now?`,
    modelAnswerOutline:
      'Ask near the close of the interview to demonstrate outcome-orientation and clarify how your verified background maps to immediate team bottlenecks.',
    evidenceUsed: `Target role: ${params.jd.jobTitle}`,
  });

  return items;
}

export async function generateTailoredInterviewPrep(params: {
  userId: string;
  userHasAiConsent: boolean;
  resume: ParsedResumeData;
  jd: ParsedJobDescriptionData;
  jdRawText: string;
}): Promise<GeneratedInterviewItem[]> {
  const { data } = await callStructuredAI({
    userId: params.userId,
    userHasAiConsent: params.userHasAiConsent,
    serviceName: 'InterviewPreparationService',
    systemInstruction: `Generate tailored interview preparation questions across categories TECHNICAL, BEHAVIORAL, HR, EXPERIENCE_GAP, and ASK_EMPLOYER.
CRITICAL: Model answer outlines must ONLY reference employers, projects, and skills that actually exist in the candidate's resume. Never fabricate stories.`,
    untrustedDocumentData: JSON.stringify({
      resume: params.resume,
      jobDescription: params.jd,
    }),
    taskPrompt: `Return JSON { questions: [{ category, question, modelAnswerOutline, evidenceUsed }] } with 6-8 questions.`,
    schema: InterviewListSchema,
    deterministicFallback: () => ({
      questions: deterministicGenerateInterviewQuestions(params),
    }),
  });

  return data.questions;
}

export function evaluatePracticeAnswerDeterministically(params: {
  question: string;
  practiceAnswer: string;
  resume: ParsedResumeData;
}): { score: number; feedback: string } {
  const words = params.practiceAnswer.trim().split(/\s+/).filter(Boolean);
  const lower = params.practiceAnswer.toLowerCase();

  let score = 45;
  const notes: string[] = [];

  if (words.length >= 45 && words.length <= 260) {
    score += 20;
    notes.push('Good answer length for a 1.5–2 minute spoken response.');
  } else if (words.length < 45) {
    notes.push('Expand your answer with concrete Situation, Action, and Result details (aim for 60–180 words).');
  } else {
    score += 10;
    notes.push('Consider tightening your response so key takeaways land within 2 minutes.');
  }

  const mentionsCompanyOrProject =
    params.resume.workExperience.some((w) => lower.includes(w.company.toLowerCase())) ||
    params.resume.projects.some((p) => lower.includes(p.name.toLowerCase()));
  if (mentionsCompanyOrProject) {
    score += 18;
    notes.push('Anchored effectively in a real employer or project from your resume.');
  } else {
    notes.push('Name a specific verified employer or project from your resume to ground your example.');
  }

  const mentionsVerifiedSkill = params.resume.technicalSkills.some((s) =>
    lower.includes(s.toLowerCase())
  );
  if (mentionsVerifiedSkill) {
    score += 12;
    notes.push('Referenced verified technical skills from your background.');
  }

  if (/\b(result|outcome|delivered|improved|learned|resolved)\b/.test(lower)) {
    score += 5;
  } else {
    notes.push('Close with the concrete outcome or lesson learned (without inventing unverified numbers).');
  }

  return {
    score: Math.min(100, score),
    feedback: notes.join(' '),
  };
}

// ============================================================================
// 3. CONTEXT-AWARE AI CAREER CHAT ASSISTANT
// ============================================================================
const AssistantReplySchema = z.object({
  verifiedEvidencePoints: z.array(z.string()),
  actionableSuggestions: z.array(z.string()),
  directAnswer: z.string(),
});

export async function answerCareerAssistantQuery(params: {
  userId: string;
  userHasAiConsent: boolean;
  question: string;
  resume?: ParsedResumeData | null;
  jd?: ParsedJobDescriptionData | null;
  jdRawText?: string;
}): Promise<{
  directAnswer: string;
  verifiedEvidencePoints: string[];
  actionableSuggestions: string[];
}> {
  const deterministicReply = () => {
    if (!params.resume) {
      return {
        directAnswer:
          'Upload or select a resume first so I can ground every recommendation in your verified experience and target job description.',
        verifiedEvidencePoints: ['No resume currently selected in context.'],
        actionableSuggestions: [
          'Go to My Resumes to upload your PDF/DOCX resume.',
          'Add a target Job Description to unlock gap and score explanations.',
        ],
      };
    }

    const ats =
      params.jd && params.jdRawText
        ? runDeterministicATSAnalysis({
            resume: params.resume,
            jd: params.jd,
            jdRawText: params.jdRawText,
          })
        : null;

    const qLow = params.question.toLowerCase();
    const matched = ats?.keywordEvaluations.filter((k) => k.classification === 'MATCHED').map((k) => k.keyword) || [];
    const missing = ats?.keywordEvaluations.filter((k) => k.classification === 'MISSING') || [];
    const partial = ats?.keywordEvaluations.filter((k) => k.classification === 'PARTIAL') || [];

    const evidence: string[] = [
      `Candidate Resume: ${params.resume.personalInfo.fullName || 'Selected Resume'} (${params.resume.estimatedTotalYearsExperience} yrs est. experience, ${params.resume.technicalSkills.length} technical skills).`,
    ];
    if (ats && params.jd) {
      evidence.push(
        `Current deterministic job-fit score for "${params.jd.jobTitle}": ${ats.overallScore}/100 (Technical: ${ats.subScores.technicalScore}%, Experience: ${ats.subScores.experienceScore}%, Keywords: ${ats.subScores.keywordScore}%).`
      );
      if (matched.length > 0) {
        evidence.push(`Verified matched keywords: ${matched.slice(0, 8).join(', ')}.`);
      }
    }

    const suggestions: string[] = [];
    let directAnswer = '';

    if (qLow.includes('keyword') || qLow.includes('missing')) {
      directAnswer = ats
        ? `Your resume matches ${matched.length} target keywords, has ${partial.length} partial matches, and is missing ${missing.length} job-specific keywords.`
        : `Select a target Job Description to compare missing keywords against your ${params.resume.technicalSkills.length} extracted skills.`;
      for (const p of partial.slice(0, 2)) suggestions.push(`Partial (${p.keyword}): ${p.honestRecommendation}`);
      for (const m of missing.slice(0, 3)) suggestions.push(`Missing (${m.keyword}): ${m.learningPath || m.honestRecommendation}`);
    } else if (qLow.includes('score') || qLow.includes('low') || qLow.includes('qualified')) {
      directAnswer = ats
        ? `Your estimated job-fit score is ${ats.overallScore}/100. ${
            ats.mandatoryMissingWarning
              ? `Important: High-weight mandatory items are currently unverified (${ats.missingMandatoryItems.join(', ')}).`
              : 'Your foundational profile covers key areas, with room to strengthen keyword and bullet alignment.'
          } Note: This is an alignment estimate, not a hiring guarantee.`
        : 'Run an ATS Analysis pairing your resume with a target job description to inspect your 7-dimension score breakdown.';
      suggestions.push('Prioritize verified JD-matching technical skills at the top of your Skills section.');
      suggestions.push('Replace passive "Responsible for..." bullets with clear action verbs in the Optimizer.');
    } else if (qLow.includes('interview') || qLow.includes('prepare')) {
      directAnswer = `Focus your interview preparation on concrete STAR stories from ${
        params.resume.workExperience[0]?.company || 'your documented projects'
      } and transparent ramp-up plans for any missing tools.`;
      suggestions.push('Open Interview Prep to practice role-specific Technical, Behavioral, and Gap questions.');
      if (missing[0]) {
        suggestions.push(`Prepare an honest bridge answer for ${missing[0].keyword} citing adjacent skills.`);
      }
    } else {
      directAnswer = `To improve your resume honestly, strengthen your opening summary around your verified skills (${params.resume.technicalSkills
        .slice(0, 4)
        .join(', ') || 'core competencies'}), convert passive duty lists into specific action statements, and supply any real metrics you can verify.`;
      suggestions.push('Use the ATS Analyzer & Optimizer to generate a traceable Before/After rewrite.');
      if (missing[0]) {
        suggestions.push(`Upskilling suggestion: ${missing[0].keyword} — ${missing[0].learningPath}`);
      }
    }

    return {
      directAnswer,
      verifiedEvidencePoints: evidence,
      actionableSuggestions: suggestions,
    };
  };

  const { data } = await callStructuredAI({
    userId: params.userId,
    userHasAiConsent: params.userHasAiConsent,
    serviceName: 'CareerChatAssistantService',
    systemInstruction: `You are CareerMatch AI's honest career assistant.
1. Answer the candidate's question using ONLY their uploaded resume and selected job description.
2. Explicitly separate facts currently verified in the resume (verifiedEvidencePoints) from recommendations/upskilling ideas (actionableSuggestions).
3. NEVER invent candidate experience or give false assurances/guarantees of job eligibility or interview selection.`,
    untrustedDocumentData: JSON.stringify({
      question: params.question,
      resume: params.resume || null,
      jobDescription: params.jd || null,
    }),
    taskPrompt: `Return JSON { directAnswer, verifiedEvidencePoints[], actionableSuggestions[] }.`,
    schema: AssistantReplySchema,
    deterministicFallback: deterministicReply,
  });

  return data;
}
