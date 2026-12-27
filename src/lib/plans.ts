import type { ResumeTemplateSlug } from '@/types/domain';

export type PlanTier = 'FREE';
export type PlanCode = 'FREE';

export interface PlanDefinition {
  code: string;
  tier: string;
  name: string;
  tagline: string;
  limits: {
    maxResumes: number;
    maxMonthlyAnalyses: number;
    maxMonthlyPdfExports: number;
    allowDocxExport: boolean;
    allowAiRewrite: boolean;
    allowFullKeywordGap: boolean;
    allowCoverLetters: boolean;
    allowInterviewPrep: boolean;
    allowApplicationTracker: boolean;
    allowedTemplateTiers: string[];
    priorityProcessing: boolean;
  };
  features: string[];
}

export const FREE_FULL_ACCESS_PLAN: PlanDefinition = {
  code: 'FREE',
  tier: 'FREE',
  name: 'Free Full Access',
  tagline: '100% free — all ATS analysis, AI resume optimization, templates, and PDF/DOCX exports unlocked.',
  limits: {
    maxResumes: 1000,
    maxMonthlyAnalyses: 10000,
    maxMonthlyPdfExports: 10000,
    allowDocxExport: true,
    allowAiRewrite: true,
    allowFullKeywordGap: true,
    allowCoverLetters: true,
    allowInterviewPrep: true,
    allowApplicationTracker: true,
    allowedTemplateTiers: ['FREE', 'PRO', 'PREMIUM'],
    priorityProcessing: true,
  },
  features: [
    'Unlimited resume uploads (PDF, DOCX, DOC, TXT & scanned OCR)',
    'Full 7-dimension deterministic ATS match breakdown & configurable weights',
    'Complete 4-tier keyword gap analysis & learning path recommendations',
    'Evidence-verified AI resume rewriting & before/after re-scoring',
    'All 6 ATS-clean resume templates in the live split-pane editor',
    'Selectable-text ATS PDF, Styled PDF, Editable DOCX & TXT downloads',
    'Grounded Cover Letter Generator, Interview Prep Studio & Career Chat Assistant',
    'Unlimited 8-stage Job Application Tracker & pipeline analytics',
  ],
};

export const PLAN_DEFINITIONS: Record<string, PlanDefinition> = {
  FREE: FREE_FULL_ACCESS_PLAN,
};

export interface TemplateMetadata {
  slug: ResumeTemplateSlug;
  name: string;
  description: string;
  minTier: string;
  bestFor: string;
  accentDefault: string;
}

export const RESUME_TEMPLATES: TemplateMetadata[] = [
  {
    slug: 'ats-professional',
    name: 'ATS Professional',
    description: 'Strict single-column hierarchy optimized for Workday, Greenhouse, Lever, and Taleo parsers.',
    minTier: 'FREE',
    bestFor: 'Corporate, Operations, Finance & General Applications',
    accentDefault: '#132743',
  },
  {
    slug: 'modern-professional',
    name: 'Modern Professional',
    description: 'Clean contemporary typography with subtle azure-navy dividers and crisp metric highlights.',
    minTier: 'FREE',
    bestFor: 'Product Management, Marketing, SaaS & Consulting',
    accentDefault: '#0284C7',
  },
  {
    slug: 'executive',
    name: 'Executive Leadership',
    description: 'Commanding serif-accented layout emphasizing board impact, P&L ownership, and strategic competencies.',
    minTier: 'FREE',
    bestFor: 'Director, VP, C-Suite & Senior Management',
    accentDefault: '#0d1b30',
  },
  {
    slug: 'minimalist',
    name: 'Minimalist Clean',
    description: 'Generous whitespace, restrained monochrome rules, and ultra-readable body rhythm.',
    minTier: 'FREE',
    bestFor: 'Design, Strategy, Research & Editorial',
    accentDefault: '#334155',
  },
  {
    slug: 'technical',
    name: 'Technical & Engineering',
    description: 'Structured categorized skills matrix, architecture project highlights, and dense scannable bullets.',
    minTier: 'FREE',
    bestFor: 'Software Engineering, Data Science, DevOps & Cybersecurity',
    accentDefault: '#1e3a5f',
  },
  {
    slug: 'graduate',
    name: 'Graduate / Entry-Level',
    description: 'Elevates education, capstone projects, certifications, internships, and transferable competencies first.',
    minTier: 'FREE',
    bestFor: 'Recent Graduates, Interns & Career Switchers',
    accentDefault: '#2563EB',
  },
];

export function getPlanByCode(_code?: string | null): PlanDefinition {
  return FREE_FULL_ACCESS_PLAN;
}
