import {
  ParsedJobDescriptionSchema,
  type ParsedJobDescriptionData,
  type ExtractedRequirement,
} from '@/types/domain';
import { callStructuredAI } from '@/services/ai-gateway';
import { matchLexiconInText } from '@/services/skill-lexicon';

function detectImportanceAndType(
  sentence: string,
  frequency: number
): {
  requirementType: ExtractedRequirement['requirementType'];
  weight: number;
  isPreferred: boolean;
} {
  const lower = sentence.toLowerCase();
  const isPreferred =
    /\b(preferred|nice to have|bonus|plus|desirable|ideally|advantage)\b/.test(lower);
  const isOptional = /\b(optional|familiarity with)\b/.test(lower);
  const isExplicitMandatory =
    /\b(required|must have|mandatory|minimum|essential|proven experience in)\b/.test(lower);
  const isAmbiguous = /\b(exposure to|awareness of|working knowledge|etc\.)\b/.test(lower);

  if (frequency >= 3 && !isPreferred) {
    return {
      requirementType: 'REPEATED_EMPHASIZED',
      weight: Math.min(10, 8 + Math.min(2, frequency - 2)),
      isPreferred: false,
    };
  }
  if (isOptional) {
    return { requirementType: 'OPTIONAL', weight: 3, isPreferred: true };
  }
  if (isPreferred) {
    return { requirementType: 'PREFERRED', weight: 4.5, isPreferred: true };
  }
  if (isAmbiguous) {
    return { requirementType: 'AMBIGUOUS', weight: 5, isPreferred: false };
  }
  if (isExplicitMandatory) {
    return { requirementType: 'EXPLICIT_REQUIRED', weight: 9, isPreferred: false };
  }
  return {
    requirementType: 'EXPLICIT_REQUIRED',
    weight: frequency >= 2 ? 8 : 6.5,
    isPreferred: false,
  };
}

export function deterministicParseJobDescription(
  rawText: string,
  overrideMeta?: { title?: string; company?: string }
): ParsedJobDescriptionData {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Detect job title & company
  let jobTitle = overrideMeta?.title?.trim() || '';
  let companyName = overrideMeta?.company?.trim() || '';
  let location = '';
  let employmentType = 'Full-time';

  for (const line of lines.slice(0, 10)) {
    const titleMatch = line.match(/^(?:job\s+title|position|role)\s*:\s*(.+)$/i);
    if (titleMatch && !jobTitle) jobTitle = titleMatch[1].trim();
    const compMatch = line.match(/^(?:company|organization|employer)\s*:\s*(.+)$/i);
    if (compMatch && !companyName) companyName = compMatch[1].trim();
    const locMatch = line.match(/^(?:location)\s*:\s*(.+)$/i);
    if (locMatch && !location) location = locMatch[1].trim();
  }

  if (!jobTitle && lines[0]) {
    jobTitle = lines[0].slice(0, 90);
  }

  if (/\b(part-time|part time)\b/i.test(rawText)) employmentType = 'Part-time';
  else if (/\b(contract|contractor|freelance)\b/i.test(rawText)) employmentType = 'Contract';
  else if (/\b(internship|intern)\b/i.test(rawText)) employmentType = 'Internship';
  else if (/\b(remote)\b/i.test(rawText) && !location) location = 'Remote';

  // Detect minimum years of experience
  const yearsMatch = rawText.match(/(\d{1,2})\+?\s*(?:-\s*\d{1,2}\s*)?years?\s+(?:of\s+)?(?:relevant\s+|professional\s+)?experience/i);
  const minYearsExperience = yearsMatch ? Number(yearsMatch[1]) : null;

  const lexiconHits = matchLexiconInText(rawText);

  const requiredSkills: string[] = [];
  const preferredSkills: string[] = [];
  const technicalSkills: string[] = [];
  const softSkills: string[] = [];
  const certifications: string[] = [];
  const requiredTools: string[] = [];
  const industryKnowledge: string[] = [];
  const responsibilities: string[] = [];
  const experienceRequirements: string[] = [];
  const educationalRequirements: string[] = [];
  const languageRequirements: string[] = [];
  const otherQualifications: string[] = [];
  const classifiedRequirements: ExtractedRequirement[] = [];

  // Process lexicon matches with contextual sentence inspection
  for (const hit of lexiconHits) {
    const escaped = hit.entry.aliases[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const contextLine =
      lines.find((l) => new RegExp(escaped, 'i').test(l)) || hit.entry.canonical;
    const { requirementType, weight, isPreferred } = detectImportanceAndType(
      contextLine,
      hit.count
    );

    if (hit.entry.category === 'TECHNICAL') {
      technicalSkills.push(hit.entry.canonical);
      if (isPreferred) preferredSkills.push(hit.entry.canonical);
      else requiredSkills.push(hit.entry.canonical);
    } else if (hit.entry.category === 'TOOL') {
      requiredTools.push(hit.entry.canonical);
      if (isPreferred) preferredSkills.push(hit.entry.canonical);
      else requiredSkills.push(hit.entry.canonical);
    } else if (hit.entry.category === 'SOFT_SKILL') {
      softSkills.push(hit.entry.canonical);
    } else if (hit.entry.category === 'CERTIFICATION') {
      certifications.push(hit.entry.canonical);
    } else if (hit.entry.category === 'INDUSTRY') {
      industryKnowledge.push(hit.entry.canonical);
    }

    const mappedCategory: ExtractedRequirement['category'] =
      hit.entry.category === 'CERTIFICATION'
        ? 'CERTIFICATION'
        : hit.entry.category === 'SOFT_SKILL'
        ? 'SOFT_SKILL'
        : hit.entry.category === 'TOOL'
        ? 'TOOL'
        : hit.entry.category === 'INDUSTRY'
        ? 'INDUSTRY'
        : isPreferred
        ? 'PREFERRED'
        : 'TECHNICAL';

    classifiedRequirements.push({
      category: mappedCategory,
      requirementType,
      text: hit.entry.canonical,
      normalizedKey: hit.entry.canonical.toLowerCase(),
      importanceWeight: weight,
      frequency: hit.count,
      minYears: null,
    });
  }

  // Classify bullet lines for responsibilities, education, and experience
  let activeHeading = '';
  for (const line of lines) {
    if (/^(responsibilities|what you['’]?ll do|duties|key responsibilities|role overview)\s*:?$/i.test(line)) {
      activeHeading = 'RESP';
      continue;
    }
    if (/^(requirements|qualifications|what we['’]?re looking for|minimum qualifications)\s*:?$/i.test(line)) {
      activeHeading = 'REQ';
      continue;
    }
    if (/^(preferred|nice to have|bonus qualifications)\s*:?$/i.test(line)) {
      activeHeading = 'PREF';
      continue;
    }

    const clean = line.replace(/^[•\-*▪◦]\s*/, '').trim();
    if (clean.length < 8) continue;

    if (
      /\b(bachelor|master|b\.?sc|m\.?sc|degree|ph\.?d|mba|computer science|engineering|business administration)\b/i.test(
        clean
      ) &&
      /\b(degree|bachelor|master|b\.?sc|m\.?sc|mba|ph\.?d|graduate|education)\b/i.test(clean)
    ) {
      educationalRequirements.push(clean);
      const { requirementType, weight } = detectImportanceAndType(clean, 1);
      classifiedRequirements.push({
        category: 'EDUCATION',
        requirementType,
        text: clean,
        normalizedKey: `edu:${clean.slice(0, 48).toLowerCase()}`,
        importanceWeight: weight,
        frequency: 1,
        minYears: null,
      });
      continue;
    }

    if (/\b(\d+\+?\s*years?)\b/i.test(clean)) {
      experienceRequirements.push(clean);
      const yr = clean.match(/(\d{1,2})\+?\s*years?/i);
      classifiedRequirements.push({
        category: 'EXPERIENCE',
        requirementType: activeHeading === 'PREF' ? 'PREFERRED' : 'EXPLICIT_REQUIRED',
        text: clean,
        normalizedKey: `exp:${clean.slice(0, 48).toLowerCase()}`,
        importanceWeight: activeHeading === 'PREF' ? 5 : 9,
        frequency: 1,
        minYears: yr ? Number(yr[1]) : null,
      });
      continue;
    }

    if (/\b(fluent in|proficiency in english|bilingual|language)\b/i.test(clean)) {
      languageRequirements.push(clean);
    }

    if (
      activeHeading === 'RESP' ||
      /^(design|build|develop|manage|lead|analyze|collaborate|maintain|deliver|coordinate|implement|optimize|drive|own|create|support)\b/i.test(
        clean
      )
    ) {
      responsibilities.push(clean);
    } else if (activeHeading === 'PREF') {
      otherQualifications.push(clean);
    } else if (activeHeading === 'REQ' && /^[•\-*]/.test(line)) {
      otherQualifications.push(clean);
    }
  }

  // Add explicit mandatory marker items for top critical technical/experience items
  if (minYearsExperience) {
    classifiedRequirements.unshift({
      category: 'MANDATORY',
      requirementType: 'EXPLICIT_REQUIRED',
      text: `${minYearsExperience}+ years of relevant experience`,
      normalizedKey: `mandatory:years:${minYearsExperience}`,
      importanceWeight: 9.5,
      frequency: 1,
      minYears: minYearsExperience,
    });
  }

  return ParsedJobDescriptionSchema.parse({
    jobTitle: jobTitle || 'Target Position',
    companyName,
    location,
    employmentType,
    minYearsExperience,
    experienceRequirements,
    educationalRequirements,
    requiredSkills,
    preferredSkills,
    technicalSkills,
    softSkills,
    certifications,
    responsibilities: responsibilities.slice(0, 18),
    requiredTools,
    industryKnowledge,
    languageRequirements,
    otherQualifications: otherQualifications.slice(0, 12),
    classifiedRequirements,
  });
}

export async function parseJobDescriptionDocument(params: {
  rawText: string;
  userId: string;
  userHasAiConsent: boolean;
  overrideMeta?: { title?: string; company?: string };
}): Promise<ParsedJobDescriptionData> {
  const { data } = await callStructuredAI({
    userId: params.userId,
    userHasAiConsent: params.userHasAiConsent,
    serviceName: 'JobDescriptionParserService',
    systemInstruction: `Extract and classify ONLY requirements explicitly present in the job description.
Do NOT assume qualifications that are not written in the posting.
Classify every requirement into categories: MANDATORY, PREFERRED, TECHNICAL, EXPERIENCE, EDUCATION, CERTIFICATION, SOFT_SKILL, INDUSTRY, TOOL,
and requirementType: EXPLICIT_REQUIRED, PREFERRED, OPTIONAL, REPEATED_EMPHASIZED, AMBIGUOUS with importanceWeight 1-10.`,
    untrustedDocumentData: params.rawText,
    taskPrompt: `Return JSON matching ParsedJobDescriptionSchema. Use override title="${
      params.overrideMeta?.title || ''
    }" and company="${params.overrideMeta?.company || ''}" when provided.`,
    schema: ParsedJobDescriptionSchema,
    deterministicFallback: () =>
      deterministicParseJobDescription(params.rawText, params.overrideMeta),
  });

  if (params.overrideMeta?.title) data.jobTitle = params.overrideMeta.title;
  if (params.overrideMeta?.company) data.companyName = params.overrideMeta.company;
  if (data.classifiedRequirements.length === 0) {
    const fallback = deterministicParseJobDescription(params.rawText, params.overrideMeta);
    data.classifiedRequirements = fallback.classifiedRequirements;
  }

  return data;
}
