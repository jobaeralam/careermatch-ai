import crypto from 'node:crypto';
import {
  ParsedResumeSchema,
  type ParsedResumeData,
  type WorkExperienceItem,
  type EducationItem,
  type CertificationItem,
  type ProjectItem,
} from '@/types/domain';
import { callStructuredAI } from '@/services/ai-gateway';
import { matchLexiconInText } from '@/services/skill-lexicon';

const SECTION_HEADER_PATTERNS: Array<{ key: string; regex: RegExp }> = [
  { key: 'SUMMARY', regex: /^(professional\s+summary|executive\s+summary|summary|profile|about\s+me)\s*:?$/i },
  { key: 'OBJECTIVE', regex: /^(career\s+objective|objective)\s*:?$/i },
  { key: 'EXPERIENCE', regex: /^(work\s+experience|professional\s+experience|employment\s+history|experience|career\s+history)\s*:?$/i },
  { key: 'EDUCATION', regex: /^(education|academic\s+background|qualifications)\s*:?$/i },
  { key: 'SKILLS', regex: /^(technical\s+skills|core\s+competencies|skills\s*&\s*technologies|skills|competencies|technologies)\s*:?$/i },
  { key: 'CERTIFICATIONS', regex: /^(certifications?|licenses?\s*&\s*certifications?|professional\s+certifications?)\s*:?$/i },
  { key: 'PROJECTS', regex: /^(projects|key\s+projects|academic\s+projects|selected\s+projects)\s*:?$/i },
  { key: 'ACHIEVEMENTS', regex: /^(key\s+achievements|achievements|accomplishments)\s*:?$/i },
  { key: 'AWARDS', regex: /^(awards|honors\s*&\s*awards|honors)\s*:?$/i },
  { key: 'PUBLICATIONS', regex: /^(publications|research)\s*:?$/i },
  { key: 'VOLUNTEER', regex: /^(volunteer\s+experience|volunteering|community\s+involvement)\s*:?$/i },
  { key: 'LANGUAGES', regex: /^(languages)\s*:?$/i },
];

export function deterministicParseResume(rawText: string): ParsedResumeData {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{3,4}[\s.-]?\d{4}/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?/i);
  const githubOrPortfolioMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+\/?/i);
  const websiteMatch = rawText.match(/https?:\/\/(?!(?:www\.)?(?:linkedin|github)\.com)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/\S*)?/i);

  // First non-contact line is typically candidate's full name
  let fullName = '';
  let headline = '';
  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const line = lines[i];
    if (
      !line.includes('@') &&
      !/^\+?\d/.test(line) &&
      !SECTION_HEADER_PATTERNS.some((p) => p.regex.test(line))
    ) {
      if (!fullName && line.split(/\s+/).length <= 6) {
        fullName = line.replace(/[|•].*$/, '').trim();
      } else if (fullName && !headline && line.length <= 90 && !line.includes('linkedin.com')) {
        headline = line;
      }
    }
  }

  // Location detection in top header lines
  let location = '';
  const headerSlice = lines.slice(0, 6).join(' | ');
  const locMatch = headerSlice.match(
    /\b([A-Z][a-zA-Z .]+,\s*(?:[A-Z]{2}|Bangladesh|USA|UK|Canada|Australia|Germany|Remote|[A-Z][a-zA-Z]+))\b/
  );
  if (locMatch) location = locMatch[1];

  // Bucket lines into sections
  const sections: Record<string, string[]> = { HEADER: [] };
  const detectedSections: string[] = [];
  let currentSection = 'HEADER';

  for (const line of lines) {
    const matchedHeader = SECTION_HEADER_PATTERNS.find((p) => p.regex.test(line));
    if (matchedHeader) {
      currentSection = matchedHeader.key;
      if (!detectedSections.includes(currentSection)) {
        detectedSections.push(currentSection);
      }
      if (!sections[currentSection]) sections[currentSection] = [];
      continue;
    }
    if (!sections[currentSection]) sections[currentSection] = [];
    sections[currentSection].push(line);
  }

  const professionalSummary = (sections.SUMMARY || []).join(' ').trim();
  const careerObjective = (sections.OBJECTIVE || []).join(' ').trim();

  // Extract skills via lexicon + explicit comma/pipe lists in SKILLS section
  const lexiconMatches = matchLexiconInText(rawText);
  const technicalSkills = new Set<string>();
  const softSkills = new Set<string>();

  for (const m of lexiconMatches) {
    if (m.entry.category === 'SOFT_SKILL') {
      softSkills.add(m.entry.canonical);
    } else if (m.entry.category === 'TECHNICAL' || m.entry.category === 'TOOL') {
      technicalSkills.add(m.entry.canonical);
    }
  }

  for (const skillLine of sections.SKILLS || []) {
    const cleaned = skillLine.replace(/^[•\-*]\s*/, '').replace(/^[A-Za-z &/]+:\s*/, '');
    for (const token of cleaned.split(/[,|•;]/)) {
      const t = token.trim();
      if (t.length >= 2 && t.length <= 36) {
        technicalSkills.add(t);
      }
    }
  }

  // Parse Work Experience items
  const workExperience: WorkExperienceItem[] = [];
  const expLines = sections.EXPERIENCE || [];
  const dateRangeRegex =
    /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*(?:–|—|-|to)\s*(Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\b/i;

  let currentExp: WorkExperienceItem | null = null;

  for (const line of expLines) {
    const isBullet = /^[•\-*▪◦]/.test(line);
    const dateMatch = line.match(dateRangeRegex);

    if (!isBullet && (dateMatch || /\s(?:\||at|—|-)\s/.test(line)) && line.length < 130) {
      if (currentExp) workExperience.push(currentExp);

      const withoutDate = dateMatch ? line.replace(dateMatch[0], '').trim() : line;
      const parts = withoutDate
        .split(/\s*(?:\||—| - |\bat\b|,)\s*/i)
        .map((s) => s.trim())
        .filter(Boolean);

      currentExp = {
        id: crypto.randomUUID(),
        jobTitle: parts[0] || 'Professional Role',
        company: parts[1] || 'Employer',
        location: parts[2] || '',
        startDate: dateMatch?.[1] || '',
        endDate: dateMatch?.[2] || '',
        isCurrent: /present|current/i.test(dateMatch?.[2] || ''),
        responsibilities: [],
        achievements: [],
      };
    } else if (currentExp) {
      const cleanedBullet = line.replace(/^[•\-*▪◦]\s*/, '').trim();
      if (cleanedBullet) {
        if (/\b(\d+%|\$\d+|\d+x|reduced|increased|improved|saved|launched|awarded)\b/i.test(cleanedBullet)) {
          currentExp.achievements.push(cleanedBullet);
        } else {
          currentExp.responsibilities.push(cleanedBullet);
        }
      }
    }
  }
  if (currentExp) workExperience.push(currentExp);

  // Estimate years of experience from detected 4-digit years in EXPERIENCE
  const expText = expLines.join(' ');
  const yearsFound = Array.from(expText.matchAll(/\b(19\d{2}|20\d{2})\b/g)).map((m) => Number(m[1]));
  let estimatedYears = 0;
  if (yearsFound.length >= 1) {
    const minYear = Math.min(...yearsFound);
    const currentYear = new Date().getFullYear();
    const maxYear = /present|current/i.test(expText)
      ? currentYear
      : Math.max(...yearsFound);
    estimatedYears = Math.max(0, Math.min(40, maxYear - minYear));
  }

  // Parse Education
  const education: EducationItem[] = [];
  for (const line of sections.EDUCATION || []) {
    const clean = line.replace(/^[•\-*]\s*/, '').trim();
    if (!clean) continue;
    if (
      /\b(bachelor|master|b\.?sc|m\.?sc|b\.?a|m\.?b\.?a|ph\.?d|associate|diploma|university|college|institute|degree)\b/i.test(
        clean
      )
    ) {
      const yearMatch = clean.match(/\b(19\d{2}|20\d{2})\b/);
      const parts = clean.split(/\s*(?:\||—| - |,)\s*/);
      education.push({
        id: crypto.randomUUID(),
        degree: parts[0] || clean,
        fieldOfStudy: '',
        institution: parts[1] || parts[0] || '',
        graduationDate: yearMatch ? yearMatch[1] : '',
        gpaOrHonors: '',
      });
    }
  }

  // Parse Certifications
  const certifications: CertificationItem[] = [];
  for (const line of sections.CERTIFICATIONS || []) {
    const clean = line.replace(/^[•\-*]\s*/, '').trim();
    if (clean.length >= 3) {
      const parts = clean.split(/\s*(?:\||—| - )\s*/);
      certifications.push({
        id: crypto.randomUUID(),
        name: parts[0],
        issuer: parts[1] || '',
        date: parts[2] || '',
        credentialId: '',
      });
    }
  }

  // Parse Projects
  const projects: ProjectItem[] = [];
  for (const line of sections.PROJECTS || []) {
    const clean = line.replace(/^[•\-*]\s*/, '').trim();
    if (!clean) continue;
    const parts = clean.split(/\s*[:—-]\s*/);
    projects.push({
      id: crypto.randomUUID(),
      name: parts[0].slice(0, 80),
      role: '',
      description: parts.slice(1).join(' - ') || clean,
      technologies: matchLexiconInText(clean).map((m) => m.entry.canonical),
      link: '',
    });
  }

  const stripBullets = (arr?: string[]) =>
    (arr || []).map((s) => s.replace(/^[•\-*]\s*/, '').trim()).filter(Boolean);

  const parsedLanguages = stripBullets(sections.LANGUAGES)
    .flatMap((line) => line.split(/[,|•;]/))
    .map((l) => l.trim())
    .filter(Boolean);

  return ParsedResumeSchema.parse({
    personalInfo: {
      fullName,
      email: emailMatch?.[0] || '',
      phone: phoneMatch?.[0]?.trim() || '',
      location,
      linkedin: linkedinMatch?.[0] || '',
      portfolio: githubOrPortfolioMatch?.[0] || '',
      website: websiteMatch?.[0] || '',
    },
    headline,
    professionalSummary,
    careerObjective,
    coreCompetencies: Array.from(softSkills).slice(0, 10),
    technicalSkills: Array.from(technicalSkills).slice(0, 35),
    softSkills: Array.from(softSkills),
    workExperience,
    keyAchievements: stripBullets(sections.ACHIEVEMENTS),
    education,
    certifications,
    projects,
    languages: parsedLanguages,
    awards: stripBullets(sections.AWARDS),
    publications: stripBullets(sections.PUBLICATIONS),
    volunteerExperience: stripBullets(sections.VOLUNTEER),
    additionalInfo: [],
    detectedSections,
    estimatedTotalYearsExperience: estimatedYears,
  });
}

export async function parseResumeDocument(params: {
  rawText: string;
  userId: string;
  userHasAiConsent: boolean;
}): Promise<ParsedResumeData> {
  const { data } = await callStructuredAI({
    userId: params.userId,
    userHasAiConsent: params.userHasAiConsent,
    serviceName: 'ResumeParserService',
    systemInstruction: `Extract structured candidate information from the resume text.
CRITICAL: Extract ONLY facts explicitly written in the resume. Leave missing fields as empty strings or empty arrays. Never invent skills, dates, or achievements.`,
    untrustedDocumentData: params.rawText,
    taskPrompt: `Return a JSON object matching ParsedResumeSchema with keys:
personalInfo { fullName, email, phone, location, linkedin, portfolio, website },
headline, professionalSummary, careerObjective, coreCompetencies[], technicalSkills[], softSkills[],
workExperience[{ id, jobTitle, company, location, startDate, endDate, isCurrent, responsibilities[], achievements[] }],
keyAchievements[], education[{ id, degree, fieldOfStudy, institution, graduationDate, gpaOrHonors }],
certifications[{ id, name, issuer, date, credentialId }],
projects[{ id, name, role, description, technologies[], link }],
languages[], awards[], publications[], volunteerExperience[], additionalInfo[], detectedSections[], estimatedTotalYearsExperience.`,
    schema: ParsedResumeSchema,
    deterministicFallback: () => deterministicParseResume(params.rawText),
  });

  return data;
}
