import { z } from 'zod';

export const PersonalInfoSchema = z.object({
  fullName: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  location: z.string().default(''),
  linkedin: z.string().default(''),
  portfolio: z.string().default(''),
  website: z.string().default(''),
});

export const WorkExperienceItemSchema = z.object({
  id: z.string(),
  jobTitle: z.string(),
  company: z.string(),
  location: z.string().optional().default(''),
  startDate: z.string().default(''),
  endDate: z.string().default(''),
  isCurrent: z.boolean().optional().default(false),
  responsibilities: z.array(z.string()).default([]),
  achievements: z.array(z.string()).default([]),
});

export const EducationItemSchema = z.object({
  id: z.string(),
  degree: z.string(),
  fieldOfStudy: z.string().optional().default(''),
  institution: z.string(),
  graduationDate: z.string().default(''),
  gpaOrHonors: z.string().optional().default(''),
});

export const CertificationItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  issuer: z.string().optional().default(''),
  date: z.string().optional().default(''),
  credentialId: z.string().optional().default(''),
});

export const ProjectItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string().optional().default(''),
  description: z.string().default(''),
  technologies: z.array(z.string()).default([]),
  link: z.string().optional().default(''),
});

export const ParsedResumeSchema = z.object({
  personalInfo: PersonalInfoSchema,
  headline: z.string().default(''),
  professionalSummary: z.string().default(''),
  careerObjective: z.string().default(''),
  coreCompetencies: z.array(z.string()).default([]),
  technicalSkills: z.array(z.string()).default([]),
  softSkills: z.array(z.string()).default([]),
  workExperience: z.array(WorkExperienceItemSchema).default([]),
  keyAchievements: z.array(z.string()).default([]),
  education: z.array(EducationItemSchema).default([]),
  certifications: z.array(CertificationItemSchema).default([]),
  projects: z.array(ProjectItemSchema).default([]),
  languages: z.array(z.string()).default([]),
  awards: z.array(z.string()).default([]),
  publications: z.array(z.string()).default([]),
  volunteerExperience: z.array(z.string()).default([]),
  additionalInfo: z.array(z.string()).default([]),
  detectedSections: z.array(z.string()).default([]),
  estimatedTotalYearsExperience: z.number().default(0),
});

export type ParsedResumeData = z.infer<typeof ParsedResumeSchema>;
export type WorkExperienceItem = z.infer<typeof WorkExperienceItemSchema>;
export type EducationItem = z.infer<typeof EducationItemSchema>;
export type CertificationItem = z.infer<typeof CertificationItemSchema>;
export type ProjectItem = z.infer<typeof ProjectItemSchema>;

export const RequirementCategoryEnum = z.enum([
  'MANDATORY',
  'PREFERRED',
  'TECHNICAL',
  'EXPERIENCE',
  'EDUCATION',
  'CERTIFICATION',
  'SOFT_SKILL',
  'INDUSTRY',
  'TOOL',
]);

export const RequirementTypeEnum = z.enum([
  'EXPLICIT_REQUIRED',
  'PREFERRED',
  'OPTIONAL',
  'REPEATED_EMPHASIZED',
  'AMBIGUOUS',
]);

export const ExtractedRequirementSchema = z.object({
  category: RequirementCategoryEnum,
  requirementType: RequirementTypeEnum,
  text: z.string(),
  normalizedKey: z.string(),
  importanceWeight: z.number().min(1).max(10).default(5),
  frequency: z.number().min(1).default(1),
  minYears: z.number().nullable().optional(),
});

export const ParsedJobDescriptionSchema = z.object({
  jobTitle: z.string().default('Target Role'),
  companyName: z.string().default(''),
  location: z.string().default(''),
  employmentType: z.string().default('Full-time'),
  minYearsExperience: z.number().nullable().default(null),
  experienceRequirements: z.array(z.string()).default([]),
  educationalRequirements: z.array(z.string()).default([]),
  requiredSkills: z.array(z.string()).default([]),
  preferredSkills: z.array(z.string()).default([]),
  technicalSkills: z.array(z.string()).default([]),
  softSkills: z.array(z.string()).default([]),
  certifications: z.array(z.string()).default([]),
  responsibilities: z.array(z.string()).default([]),
  requiredTools: z.array(z.string()).default([]),
  industryKnowledge: z.array(z.string()).default([]),
  languageRequirements: z.array(z.string()).default([]),
  otherQualifications: z.array(z.string()).default([]),
  classifiedRequirements: z.array(ExtractedRequirementSchema).default([]),
});

export type ParsedJobDescriptionData = z.infer<typeof ParsedJobDescriptionSchema>;
export type ExtractedRequirement = z.infer<typeof ExtractedRequirementSchema>;

export const ScoringWeightsSchema = z.object({
  requiredTechnicalSkills: z.number().min(0).max(100).default(25),
  relevantExperience: z.number().min(0).max(100).default(25),
  responsibilitiesAndAchievements: z.number().min(0).max(100).default(20),
  educationAndCertifications: z.number().min(0).max(100).default(10),
  preferredSkills: z.number().min(0).max(100).default(10),
  jobSpecificKeywords: z.number().min(0).max(100).default(10),
});

export type ScoringWeights = z.infer<typeof ScoringWeightsSchema>;

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = {
  requiredTechnicalSkills: 25,
  relevantExperience: 25,
  responsibilitiesAndAchievements: 20,
  educationAndCertifications: 10,
  preferredSkills: 10,
  jobSpecificKeywords: 10,
};

export type ResumeTemplateSlug =
  | 'ats-professional'
  | 'modern-professional'
  | 'executive'
  | 'minimalist'
  | 'technical'
  | 'graduate';

export const ResumeStyleConfigSchema = z.object({
  fontFamily: z.enum(['Inter', 'Georgia', 'Calibri', 'Helvetica', 'Roboto Mono']).default('Calibri'),
  fontSizePt: z.number().min(9).max(13).default(10.5),
  accentColor: z.string().default('#1e3a5f'),
  lineSpacing: z.number().min(1.1).max(1.8).default(1.35),
  sectionSpacingPx: z.number().min(8).max(28).default(14),
  pageSize: z.enum(['A4', 'LETTER']).default('LETTER'),
  marginMm: z.number().min(10).max(25).default(16),
});

export type ResumeStyleConfig = z.infer<typeof ResumeStyleConfigSchema>;

export const DEFAULT_STYLE_CONFIG: ResumeStyleConfig = {
  fontFamily: 'Calibri',
  fontSizePt: 10.5,
  accentColor: '#1e3a5f',
  lineSpacing: 1.35,
  sectionSpacingPx: 14,
  pageSize: 'LETTER',
  marginMm: 16,
};

export interface ExperienceComparisonItem {
  roleTitle: string;
  company: string;
  durationLabel: string;
  matchLevel: 'STRONG' | 'PARTIAL' | 'WEAK' | 'MISSING';
  relevanceScore: number;
  matchedResponsibilities: string[];
  matchedSkills: string[];
  transferableSkills: string[];
  explanation: string;
}

export interface EducationCertComparison {
  requiredEducation: string[];
  candidateEducation: string[];
  educationMatchLevel: 'STRONG' | 'PARTIAL' | 'MISSING' | 'NOT_SPECIFIED';
  educationNote: string;
  mandatoryCertifications: string[];
  preferredCertifications: string[];
  existingCertifications: string[];
  missingMandatoryCertifications: string[];
  missingPreferredCertifications: string[];
  certificationRecommendations: string[];
}

export interface FactualChangeRecord {
  id: string;
  section: string;
  originalText: string;
  optimizedText: string;
  evidenceSource: string;
  reason: string;
  accepted: boolean;
}

export const ATS_DISCLAIMER_NOTE =
  'This is an estimated job-fit and keyword alignment score, not an official ATS score or a guarantee of interview selection.';
