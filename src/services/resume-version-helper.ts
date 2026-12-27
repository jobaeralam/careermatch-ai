import { getDb } from '@/lib/db';
import {
  DEFAULT_STYLE_CONFIG,
  type ParsedResumeData,
  type ResumeStyleConfig,
  type ResumeTemplateSlug,
} from '@/types/domain';

export interface StructuredSectionPayload {
  sectionType: string;
  title: string;
  sortOrder: number;
  isVisible: boolean;
  content: unknown;
  evidenceRef?: string;
}

export function buildSectionsFromParsedResume(
  parsed: ParsedResumeData
): StructuredSectionPayload[] {
  return [
    {
      sectionType: 'CONTACT',
      title: 'Name & Contact Information',
      sortOrder: 0,
      isVisible: true,
      content: parsed.personalInfo,
    },
    {
      sectionType: 'HEADLINE',
      title: 'Professional Headline',
      sortOrder: 1,
      isVisible: Boolean(parsed.headline),
      content: { text: parsed.headline || '' },
    },
    {
      sectionType: 'SUMMARY',
      title: 'Professional Summary',
      sortOrder: 2,
      isVisible: Boolean(parsed.professionalSummary || parsed.careerObjective),
      content: { text: parsed.professionalSummary || parsed.careerObjective || '' },
    },
    {
      sectionType: 'COMPETENCIES',
      title: 'Core Competencies',
      sortOrder: 3,
      isVisible: parsed.coreCompetencies.length > 0,
      content: { items: parsed.coreCompetencies },
    },
    {
      sectionType: 'TECHNICAL_SKILLS',
      title: 'Technical Skills',
      sortOrder: 4,
      isVisible: parsed.technicalSkills.length > 0,
      content: { items: parsed.technicalSkills },
    },
    {
      sectionType: 'EXPERIENCE',
      title: 'Work Experience',
      sortOrder: 5,
      isVisible: parsed.workExperience.length > 0,
      content: { items: parsed.workExperience },
    },
    {
      sectionType: 'ACHIEVEMENTS',
      title: 'Key Achievements',
      sortOrder: 6,
      isVisible: parsed.keyAchievements.length > 0,
      content: { items: parsed.keyAchievements },
    },
    {
      sectionType: 'EDUCATION',
      title: 'Education',
      sortOrder: 7,
      isVisible: parsed.education.length > 0,
      content: { items: parsed.education },
    },
    {
      sectionType: 'CERTIFICATIONS',
      title: 'Certifications',
      sortOrder: 8,
      isVisible: parsed.certifications.length > 0,
      content: { items: parsed.certifications },
    },
    {
      sectionType: 'PROJECTS',
      title: 'Projects',
      sortOrder: 9,
      isVisible: parsed.projects.length > 0,
      content: { items: parsed.projects },
    },
    {
      sectionType: 'LANGUAGES',
      title: 'Languages',
      sortOrder: 10,
      isVisible: parsed.languages.length > 0,
      content: { items: parsed.languages },
    },
    {
      sectionType: 'ADDITIONAL',
      title: 'Additional Relevant Information',
      sortOrder: 11,
      isVisible:
        parsed.awards.length + parsed.publications.length + parsed.volunteerExperience.length > 0,
      content: {
        awards: parsed.awards,
        publications: parsed.publications,
        volunteerExperience: parsed.volunteerExperience,
        additionalInfo: parsed.additionalInfo,
      },
    },
  ];
}

export async function createResumeVersionSnapshot(params: {
  resumeId: string;
  label: string;
  parsedData: ParsedResumeData;
  templateSlug?: ResumeTemplateSlug;
  styleConfig?: ResumeStyleConfig;
  changeDiff?: unknown;
}) {
  const prisma = await getDb();
  const latest = await prisma.resumeVersion.findFirst({
    where: { resumeId: params.resumeId },
    orderBy: { versionNumber: 'desc' },
  });

  const nextVersionNumber = (latest?.versionNumber ?? 0) + 1;
  const sections = buildSectionsFromParsedResume(params.parsedData);

  const version = await prisma.resumeVersion.create({
    data: {
      resumeId: params.resumeId,
      versionNumber: nextVersionNumber,
      label: params.label,
      templateSlug: params.templateSlug || 'ats-professional',
      styleConfigJson: JSON.stringify(params.styleConfig || DEFAULT_STYLE_CONFIG),
      contentSnapshotJson: JSON.stringify(params.parsedData),
      changeDiffJson: params.changeDiff ? JSON.stringify(params.changeDiff) : null,
      sections: {
        create: sections.map((sec) => ({
          sectionType: sec.sectionType,
          title: sec.title,
          sortOrder: sec.sortOrder,
          isVisible: sec.isVisible,
          contentJson: JSON.stringify(sec.content),
          evidenceRefJson: sec.evidenceRef ? JSON.stringify({ ref: sec.evidenceRef }) : null,
        })),
      },
    },
    include: {
      sections: { orderBy: { sortOrder: 'asc' } },
    },
  });

  return version;
}
