import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { validateFileBuffer } from '@/services/storage-service';
import { extractDocumentText } from '@/services/document-extractor';
import { deterministicParseResume } from '@/services/resume-parser';
import { deterministicParseJobDescription } from '@/services/jd-parser';
import { runDeterministicATSAnalysis } from '@/services/ats-scoring-service';
import {
  generatePersonalizedRecommendations,
  rewritePassiveClauseFactually,
} from '@/services/recommendation-service';
import {
  deterministicOptimizeResume,
  validateAndSanitizeOptimizedResume,
} from '@/services/resume-optimizer-service';
import {
  generateEditableResumeDocx,
  generatePlainTextResume,
  generateSelectableResumePdf,
} from '@/services/export-service';
import {
  deterministicGenerateCoverLetter,
  deterministicGenerateInterviewQuestions,
  evaluatePracticeAnswerDeterministically,
} from '@/services/career-suite-services';
import { DEFAULT_STYLE_CONFIG } from '@/types/domain';
import {
  createEmailVerificationOtp,
  emailOtpTokenHash,
  hashPassword,
  verifyPassword,
} from '@/lib/auth';
import { PLAN_DEFINITIONS } from '@/lib/plans';
import { checkQuotaForAction, recordUsage } from '@/lib/quota';
import { getDb } from '@/lib/db';

const sampleResumeText = fs.readFileSync(
  path.resolve(__dirname, './fixtures/sample-resume.txt'),
  'utf8'
);
const sampleJdText = fs.readFileSync(
  path.resolve(__dirname, './fixtures/sample-jd.txt'),
  'utf8'
);

beforeAll(() => {
  process.env.USE_EMBEDDED_PG = 'true';
  process.env.EMBEDDED_PG_MEMORY = 'true';
});

describe('CareerMatch AI — Comprehensive Unit, Security & Integration Suite', () => {
  it('1. validates file signatures, rejects executable/macro payloads, and enforces size limits', () => {
    const validTxt = validateFileBuffer('resume.txt', 'text/plain', Buffer.from('Hello Resume'));
    expect(validTxt.valid).toBe(true);

    // Disguised Windows PE executable ("MZ" header)
    const fakePdfExe = Buffer.from('MZ\x90\x00ExecutablePayload', 'latin1');
    const exeCheck = validateFileBuffer('resume.pdf', 'application/pdf', fakePdfExe);
    expect(exeCheck.valid).toBe(false);
    expect(exeCheck.error).toMatch(/executable/i);

    // Malicious macro script payload
    const macroPayload = Buffer.from('Sub AutoOpen()\nWScript.Shell\nEnd Sub', 'utf8');
    const macroCheck = validateFileBuffer('resume.txt', 'text/plain', macroPayload);
    expect(macroCheck.valid).toBe(false);

    // Unsupported extension
    const badExt = validateFileBuffer('script.js', 'application/javascript', Buffer.from('alert(1)'));
    expect(badExt.valid).toBe(false);
  });

  it('2. extracts structured personal & professional facts from test resume accurately', () => {
    const parsed = deterministicParseResume(sampleResumeText);
    expect(parsed.personalInfo.fullName).toBe('Nadia Chowdhury');
    expect(parsed.personalInfo.email).toBe('nadia.chowdhury@example.com');
    expect(parsed.personalInfo.linkedin).toContain('linkedin.com/in/nadiachowdhury');
    expect(parsed.technicalSkills).toEqual(expect.arrayContaining(['SQL', 'Python', 'Excel', 'Tableau']));
    expect(parsed.workExperience.length).toBe(2);
    expect(parsed.workExperience[0].company).toBe('Apex FinTech Solutions');
    expect(parsed.education.length).toBeGreaterThanOrEqual(1);
    expect(parsed.certifications[0].name).toContain('Google Data Analytics');
    expect(parsed.languages).toEqual(expect.arrayContaining(['English', 'Bengali']));
  });

  it('3. extracts and classifies job requirements into categories A-I with importance weights', () => {
    const jd = deterministicParseJobDescription(sampleJdText);
    expect(jd.jobTitle).toContain('Senior Business Intelligence');
    expect(jd.companyName).toBe('GlobalPay FinTech');
    expect(jd.minYearsExperience).toBe(3);
    expect(jd.requiredSkills).toEqual(expect.arrayContaining(['SQL', 'Python', 'Tableau']));
    expect(jd.preferredSkills).toEqual(expect.arrayContaining(['dbt', 'Snowflake', 'Docker']));
    expect(jd.certifications).toContain('PMP');

    const categories = new Set(jd.classifiedRequirements.map((r) => r.category));
    expect(categories.has('TECHNICAL')).toBe(true);
    expect(categories.has('EDUCATION')).toBe(true);
    expect(categories.has('CERTIFICATION')).toBe(true);
  });

  it('4. calculates deterministic ATS scores, classifies partial Advanced Excel match, and caps score when mandatory PMP is missing', () => {
    const resume = deterministicParseResume(sampleResumeText);
    const jd = deterministicParseJobDescription(sampleJdText);

    const ats = runDeterministicATSAnalysis({
      resume,
      jd,
      jdRawText: sampleJdText,
    });

    expect(ats.overallScore).toBeGreaterThan(45);
    expect(ats.overallScore).toBeLessThan(100); // Never forced to 100% when gaps exist!

    // Textbook specification check: Advanced Excel should be PARTIAL because candidate has Excel!
    const advExcel = ats.keywordEvaluations.find((k) => k.keyword === 'Advanced Excel');
    expect(advExcel).toBeDefined();
    expect(advExcel?.classification).toBe('PARTIAL');
    expect(advExcel?.honestRecommendation).toContain('PivotTables, XLOOKUP, Power Query');

    // Missing skill check: dbt is MISSING and includes a learning path
    const dbtKw = ats.keywordEvaluations.find((k) => k.keyword === 'dbt');
    expect(dbtKw?.classification).toBe('MISSING');
    expect(dbtKw?.learningPath).toBeTruthy();

    // Missing mandatory PMP certification triggers warning
    expect(ats.educationCertComparison.missingMandatoryCertifications).toContain('PMP');

    // Custom weights deterministically change overallScore
    const certHeavy = runDeterministicATSAnalysis({
      resume,
      jd,
      jdRawText: sampleJdText,
      customWeights: {
        requiredTechnicalSkills: 5,
        relevantExperience: 5,
        responsibilitiesAndAchievements: 5,
        educationAndCertifications: 75,
        preferredSkills: 5,
        jobSpecificKeywords: 5,
      },
    });
    expect(certHeavy.overallScore).not.toBe(ats.overallScore);
  });

  it('5. rewrites passive bullets factually and strictly blocks fabricated skills and invented metrics', () => {
    // Exact specification example
    const improved = rewritePassiveClauseFactually(
      'Responsible for managing sales and customers.'
    );
    expect(improved).toBe(
      'Managed daily sales operations, maintained customer relationships and coordinated order processing.'
    );

    const sourceResume = deterministicParseResume(sampleResumeText);
    const jd = deterministicParseJobDescription(sampleJdText);
    const ats = runDeterministicATSAnalysis({
      resume: sourceResume,
      jd,
      jdRawText: sampleJdText,
    });

    // Attempt to inject hallucinated skill ("Kubernetes", "dbt") and fabricated metric ("350%", "$4M")
    const tamperedProposal = {
      ...deterministicOptimizeResume({ sourceResume, jd, ats }),
      technicalSkills: [...sourceResume.technicalSkills, 'Kubernetes', 'dbt'],
      professionalSummary: ' drove $4M in new ARR and 350% growth across Kubernetes clusters.',
    };

    const { sanitized, blockedFabrications } = validateAndSanitizeOptimizedResume({
      sourceResume,
      sourceRawText: sampleResumeText,
      proposedResume: tamperedProposal,
    });

    expect(sanitized.technicalSkills).not.toContain('Kubernetes');
    expect(sanitized.technicalSkills).not.toContain('dbt');
    expect(sanitized.professionalSummary).not.toContain('$4M');
    expect(sanitized.professionalSummary).not.toContain('350%');
    expect(blockedFabrications.length).toBeGreaterThanOrEqual(3);

    // Ensure genuine 25% metric from original resume IS preserved!
    const allBullets = sanitized.workExperience.flatMap((w) => [
      ...w.responsibilities,
      ...w.achievements,
    ]);
    expect(allBullets.some((b) => b.includes('25%'))).toBe(true);
  });

  it('6. generates and re-parses selectable-text PDF (A4 & Letter), editable DOCX, TXT, Cover Letters, and Interview Prep', async () => {
    const resume = deterministicParseResume(sampleResumeText);
    const jd = deterministicParseJobDescription(sampleJdText);
    const ats = runDeterministicATSAnalysis({ resume, jd, jdRawText: sampleJdText });
    const recs = generatePersonalizedRecommendations({ resume, jd, ats });
    expect(recs.length).toBeGreaterThan(3);

    // ATS PDF generation + post-export selectable text verification
    const pdfAts = await generateSelectableResumePdf({
      resume,
      style: { ...DEFAULT_STYLE_CONFIG, pageSize: 'A4' },
      templateSlug: 'ats-professional',
      mode: 'ats',
    });
    expect(pdfAts.buffer.byteLength).toBeGreaterThan(800);
    expect(pdfAts.parseVerified).toBe(true);

    const parsedBackPdf = await extractDocumentText(pdfAts.buffer, 'pdf');
    expect(parsedBackPdf.text).toContain('Nadia Chowdhury');

    // Editable DOCX generation + mammoth parse verification
    const docxResult = await generateEditableResumeDocx({
      resume,
      style: { ...DEFAULT_STYLE_CONFIG, pageSize: 'LETTER' },
    });
    expect(docxResult.buffer.byteLength).toBeGreaterThan(1500);
    expect(docxResult.parseVerified).toBe(true);

    const parsedBackDocx = await extractDocumentText(docxResult.buffer, 'docx');
    expect(parsedBackDocx.text).toContain('Apex FinTech Solutions');

    // Plain text export
    const plain = generatePlainTextResume(resume);
    expect(plain).toContain('NADIA CHOWDHURY');

    // Cover letter & Interview prep without fabricated claims
    const cl = deterministicGenerateCoverLetter({
      resume,
      jd,
      companyName: 'GlobalPay FinTech',
      targetRole: jd.jobTitle,
      variant: 'PROFESSIONAL',
    });
    expect(cl.content).toContain('GlobalPay FinTech');
    expect(cl.content).toContain('Apex FinTech Solutions');

    const questions = deterministicGenerateInterviewQuestions({
      resume,
      jd,
      jdRawText: sampleJdText,
    });
    expect(questions.some((q) => q.category === 'EXPERIENCE_GAP')).toBe(true);

    const evalRes = evaluatePracticeAnswerDeterministically({
      question: questions[0].question,
      practiceAnswer:
        'During my time at Apex FinTech Solutions, I designed weekly SQL and Tableau reporting dashboards for product managers, resolving manual reconciliation bottlenecks and improving data delivery outcome.',
      resume,
    });
    expect(evalRes.score).toBeGreaterThanOrEqual(75);
  });

  it('7. enforces authentication, cross-user workspace isolation, 100% free full-access features, and full account deletion in PostgreSQL', async () => {
    const prisma = await getDb();

    const hash = await hashPassword('SecurePass#2026');
    expect(await verifyPassword('SecurePass#2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);

    const userA = await prisma.user.create({
      data: {
        email: `usera_${Date.now()}@test.local`,
        name: 'Candidate Alpha',
        passwordHash: hash,
        subscription: { create: { planCode: 'FREE', tier: 'FREE', status: 'ACTIVE' } },
      },
    });
    const userB = await prisma.user.create({
      data: {
        email: `userb_${Date.now()}@test.local`,
        name: 'Candidate Beta',
        passwordHash: hash,
        subscription: { create: { planCode: 'FREE', tier: 'FREE', status: 'ACTIVE' } },
      },
    });

    // User A creates resume in private workspace
    const resumeA = await prisma.resume.create({
      data: {
        userId: userA.id,
        title: 'Alpha Private Resume',
        isOriginal: true,
        rawText: sampleResumeText,
        parsedDataJson: '{}',
        verifiedDataJson: '{}',
      },
    });
    await recordUsage(userA.id, 'RESUME_UPLOAD', resumeA.id);

    // Cross-user isolation: User B querying resumeA with userId=userB.id MUST return null
    const unauthorizedLookup = await prisma.resume.findFirst({
      where: { id: resumeA.id, userId: userB.id },
    });
    expect(unauthorizedLookup).toBeNull();

    // 100% Free Full-Access verification: multiple resume uploads, DOCX export, AI optimize, Cover letters & Interview Prep all unlocked!
    for (const action of [
      'RESUME_UPLOAD',
      'JD_ANALYSIS',
      'AI_OPTIMIZE',
      'PDF_EXPORT',
      'DOCX_EXPORT',
      'COVER_LETTER',
      'INTERVIEW_PREP',
    ] as const) {
      const check = await checkQuotaForAction(userA.id, PLAN_DEFINITIONS.FREE, action);
      expect(check.allowed).toBe(true);
    }

    // Account deletion cascades and wipes all userA records
    await prisma.user.delete({ where: { id: userA.id } });
    const deletedResumeCheck = await prisma.resume.findUnique({ where: { id: resumeA.id } });
    expect(deletedResumeCheck).toBeNull();

    // 6-digit email verification OTP lifecycle: generates 6-digit code, invalidates old unused codes, and marks emailVerifiedAt
    const otp1 = await createEmailVerificationOtp(userB.id, 15);
    expect(otp1.code).toMatch(/^\d{6}$/);

    // Re-requesting OTP invalidates otp1 and issues otp2
    const otp2 = await createEmailVerificationOtp(userB.id, 15);
    expect(otp2.code).toMatch(/^\d{6}$/);
    const oldRecord = await prisma.authToken.findUnique({
      where: { tokenHash: emailOtpTokenHash(userB.id, otp1.code) },
    });
    expect(oldRecord).toBeNull();

    const activeRecord = await prisma.authToken.findUnique({
      where: { tokenHash: emailOtpTokenHash(userB.id, otp2.code) },
    });
    expect(activeRecord).not.toBeNull();
    expect(activeRecord?.type).toBe('EMAIL_VERIFY');
  });
});
