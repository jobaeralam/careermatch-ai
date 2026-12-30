'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Upload,
  FileSearch,
  Sparkles,
  Download,
  ShieldCheck,
  BarChart3,
  FileText,
  Layers,
  Lock,
  Moon,
  Sun,
  ChevronDown,
  Award,
  Check,
  Menu,
  X,
} from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { ScoreGauge } from '@/components/ui/score-gauge';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FreeAccessBanner } from '@/components/ui/FreeAccessBanner';
import { FREE_FULL_ACCESS_PLAN, RESUME_TEMPLATES } from '@/lib/plans';
import { ATS_DISCLAIMER_NOTE } from '@/types/domain';

export interface GenuineFeedbackItem {
  id: string;
  authorName: string;
  authorRole: string;
  comment: string;
  createdAt: string;
}

interface LandingPageProps {
  isAuthenticated: boolean;
  verifiedFeedback: GenuineFeedbackItem[];
}

export function LandingPage({
  isAuthenticated: initialIsAuthenticated,
  verifiedFeedback: initialVerifiedFeedback,
}: LandingPageProps) {
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoTab, setDemoTab] = useState<'upload' | 'analysis' | 'rewrite'>('upload');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isAuthenticated, setIsAuthenticated] = useState(initialIsAuthenticated);
  const [verifiedFeedback, setVerifiedFeedback] =
    useState<GenuineFeedbackItem[]>(initialVerifiedFeedback);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/public/landing')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (typeof data.isAuthenticated === 'boolean') {
          setIsAuthenticated(data.isAuthenticated);
        }
        if (Array.isArray(data.verifiedFeedback) && data.verifiedFeedback.length > 0) {
          setVerifiedFeedback(data.verifiedFeedback);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const primaryHref = isAuthenticated ? '/dashboard/analyze' : '/register';

  const faqs = [
    {
      q: 'Does CareerMatch AI ever invent skills, metrics, or work history?',
      a: 'Never. Every recommendation and rewritten bullet is strictly validated against your uploaded source resume and facts you explicitly confirm. Unsupported job requirements are surfaced transparently as gap recommendations or learning paths rather than fabricated.',
    },
    {
      q: 'Is the 0–100 score an official score from a specific ATS vendor?',
      a: 'No single universal ATS score exists across Workday, Greenhouse, Lever, or Taleo. CareerMatch AI computes a transparent, deterministic weighted job-fit and keyword alignment score from actual evidence mapped between your resume and the job description—and lets you inspect or customize the weights.',
    },
    {
      q: 'Which file formats can I upload and export?',
      a: 'You can upload PDF (including scanned PDFs via built-in OCR), DOCX, DOC, and TXT resumes up to 10 MB, and paste or upload job descriptions. Final resumes and cover letters export as selectable-text ATS PDFs, styled PDFs, editable DOCX files, and plain text in both A4 and Letter sizes.',
    },
    {
      q: 'Are my uploaded resumes kept private and excluded from AI model training?',
      a: 'Yes. Every user workspace is strictly isolated, files are stored in private non-public storage with configurable retention, and external AI processing only runs with your explicit disclosure and consent. You can export or permanently delete your account and documents at any time.',
    },
    {
      q: 'Is CareerMatch AI completely free to use?',
      a: 'Yes! CareerMatch AI is 100% free with no credit card, subscription, or payment process required. Every feature—including ATS analysis, AI resume optimization, all 6 templates, PDF and DOCX downloads, cover letters, and interview prep—is unlocked for all users.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] dark:bg-navy-950 dark:text-slate-50 transition-colors">
      {/* Prominent Top Free Announcement Banner */}
      <FreeAccessBanner isAuthenticated={isAuthenticated} />

      {/* Header Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#F8FAFC]/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#070D19]/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center">
            <BrandLogo size="md" showTagline />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            <a href="#how-it-works" className="hover:text-brand-600 dark:hover:text-brand-400">
              How It Works
            </a>
            <a href="#ats-features" className="hover:text-brand-600 dark:hover:text-brand-400">
              ATS Engine
            </a>
            <a href="#before-after" className="hover:text-brand-600 dark:hover:text-brand-400">
              Before &amp; After
            </a>
            <a href="#templates" className="hover:text-brand-600 dark:hover:text-brand-400">
              Templates
            </a>
            <a href="#free-access" className="hover:text-brand-600 dark:hover:text-brand-400">
              100% Free
            </a>
            <a href="#faq" className="hover:text-brand-600 dark:hover:text-brand-400">
              FAQ
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-navy-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-navy-700 dark:bg-brand-600 dark:hover:bg-brand-500"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-navy-800"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
                >
                  Analyze My Resume
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 dark:border-slate-800 dark:text-slate-300"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 dark:border-slate-800 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-navy-900 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium">
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
              <a href="#ats-features" onClick={() => setMobileMenuOpen(false)}>ATS Engine</a>
              <a href="#before-after" onClick={() => setMobileMenuOpen(false)}>Before &amp; After</a>
              <a href="#templates" onClick={() => setMobileMenuOpen(false)}>Templates</a>
              <a href="#free-access" onClick={() => setMobileMenuOpen(false)}>100% Free</a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)}>FAQ</a>
              <div className="mt-2 flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <Link
                  href={isAuthenticated ? '/dashboard' : '/login'}
                  className="flex-1 rounded-xl border border-slate-300 py-2 text-center font-semibold dark:border-slate-700"
                >
                  {isAuthenticated ? 'Dashboard' : 'Sign In'}
                </Link>
                <Link
                  href={primaryHref}
                  className="flex-1 rounded-xl bg-brand-600 py-2 text-center font-semibold text-white"
                >
                  Analyze Resume
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50/70 via-white to-white pt-14 pb-20 dark:border-slate-800/70 dark:from-navy-900/50 dark:via-navy-950 dark:to-navy-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              {/* Highlighted Hero Free Callout Banner */}
              <div className="mb-5 rounded-2xl border border-emerald-300/80 bg-gradient-to-r from-emerald-50 via-brand-50 to-emerald-50 p-4 shadow-xs dark:border-emerald-800 dark:from-emerald-950/50 dark:via-brand-950/40 dark:to-emerald-950/50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                      100% Free
                    </span>
                    <p className="text-xs font-bold text-navy-900 dark:text-white sm:text-sm">
                      It&apos;s fully free — Just Sign up and Enjoy the professional Resume analysis.
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-brand-700 dark:text-brand-300">
                    Created by Jobaer
                  </span>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1 text-xs font-semibold text-brand-700 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                100% Evidence-Grounded AI • Zero Fabricated Claims
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.12]">
                Build an ATS-Optimized Resume That Matches Your Dream Job.
              </h1>

              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
                Upload your current resume and job description. Our AI analyzes your qualifications,
                identifies missing keywords, recommends improvements and creates a professional
                job-specific resume.
              </p>

              <p className="mt-3 text-sm font-semibold tracking-wide text-brand-700 dark:text-brand-400">
                &ldquo;Your Experience. Your Potential. Your Perfect Resume.&rdquo;
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href={primaryHref}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:opacity-95"
                >
                  Analyze My Resume
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-navy-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-900 dark:text-slate-100 dark:hover:bg-navy-800"
                >
                  See How It Works
                </a>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400 sm:max-w-lg">
                <div>
                  <p className="text-base font-bold text-navy-900 dark:text-white">0–100</p>
                  <p>Transparent Weighted Score</p>
                </div>
                <div>
                  <p className="text-base font-bold text-navy-900 dark:text-white">PDF &amp; DOCX</p>
                  <p>Selectable ATS-Verified Exports</p>
                </div>
                <div>
                  <p className="text-base font-bold text-navy-900 dark:text-white">Zero Hallucination</p>
                  <p>Strict Evidence Traceability</p>
                </div>
              </div>
            </div>

            {/* Hero Live Score Card Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-navy-900/5 dark:border-slate-800 dark:bg-navy-900">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                      Sample Analysis Snapshot
                    </span>
                    <h2 className="text-base font-bold text-navy-900 dark:text-white">
                      Senior Data Analyst — FinTech Corp
                    </h2>
                  </div>
                  <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                    +18 pts After Optimization
                  </span>
                </div>

                <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
                  <ScoreGauge score={82} size={136} />
                  <div className="w-full space-y-2.5 text-xs">
                    {[
                      { label: 'Technical Skills (25%)', pct: 88, color: 'bg-emerald-600' },
                      { label: 'Relevant Experience (25%)', pct: 84, color: 'bg-emerald-600' },
                      { label: 'Responsibilities (20%)', pct: 79, color: 'bg-emerald-600' },
                      { label: 'Job Keywords (10%)', pct: 72, color: 'bg-orange-500' },
                      { label: 'Certifications (10%)', pct: 50, color: 'bg-red-500' },
                    ].map((bar) => (
                      <div key={bar.label}>
                        <div className="mb-1 flex justify-between font-medium text-slate-700 dark:text-slate-300">
                          <span>{bar.label}</span>
                          <span>{bar.pct}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                          <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${bar.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <p className="text-base font-bold text-emerald-700 dark:text-emerald-400">14</p>
                    <p className="text-emerald-800 dark:text-emerald-300">Matched</p>
                  </div>
                  <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-2.5 dark:border-orange-900/60 dark:bg-orange-950/30">
                    <p className="text-base font-bold text-orange-700 dark:text-orange-400">4</p>
                    <p className="text-orange-800 dark:text-orange-300">Partial</p>
                  </div>
                  <div className="rounded-xl border border-red-200 bg-red-50/70 p-2.5 dark:border-red-900/60 dark:bg-red-950/30">
                    <p className="text-base font-bold text-red-700 dark:text-red-400">2</p>
                    <p className="text-red-800 dark:text-red-300">Missing</p>
                  </div>
                </div>

                <p className="mt-4 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {ATS_DISCLAIMER_NOTE}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS */}
      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
              Simple 4-Step Workflow
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
              From Raw Resume to Tailored Application in Minutes
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-300">
              Designed for non-technical and technical job seekers alike—every step preserves your authentic career history.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                icon: Upload,
                title: 'Upload Your Resume',
                desc: 'Drop a PDF, DOCX, TXT, or scanned resume. Review and confirm extracted sections while preserving your original file untouched.',
              },
              {
                step: '02',
                icon: FileSearch,
                title: 'Add Job Requirements',
                desc: 'Paste a job posting or upload a JD file. Our parser classifies mandatory, preferred, technical, experience, and certification criteria.',
              },
              {
                step: '03',
                icon: BarChart3,
                title: 'Inspect Deterministic Score',
                desc: 'See your 0–100 weighted breakdown, matched green keywords, partial orange skills, and critical red gaps with honest advice.',
              },
              {
                step: '04',
                icon: Download,
                title: 'Optimize, Edit & Export',
                desc: 'Accept or edit evidence-backed rewrites, switch across 6 ATS-clean templates, and download selectable PDF or editable DOCX.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300 dark:border-slate-800 dark:bg-navy-900"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-brand-600 dark:bg-navy-800 dark:text-brand-400">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold text-slate-400">STEP {item.step}</span>
                </div>
                <h3 className="mt-4 text-lg font-bold text-navy-900 dark:text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. RESUME UPLOAD DEMONSTRATION */}
      <section className="border-y border-slate-100 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-navy-900/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
                Interactive Pipeline Walkthrough
              </span>
              <h2 className="mt-1 text-3xl font-extrabold text-navy-900 dark:text-white">
                See How Upload, Extraction &amp; Evidence Mapping Work
              </h2>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-navy-900">
              {[
                { id: 'upload', label: '1. Upload & Extract' },
                { id: 'analysis', label: '2. Requirement Weights' },
                { id: 'rewrite', label: '3. Verified Diff' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDemoTab(tab.id as 'upload' | 'analysis' | 'rewrite')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    demoTab === tab.id
                      ? 'bg-navy-800 text-white dark:bg-brand-600'
                      : 'text-slate-600 hover:text-navy-900 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-navy-900 sm:p-8">
            {demoTab === 'upload' && (
              <div className="grid items-center gap-8 md:grid-cols-2">
                <div className="rounded-xl border-2 border-dashed border-brand-300 bg-brand-50/40 p-8 text-center dark:border-brand-800 dark:bg-brand-950/20">
                  <Upload className="mx-auto h-10 w-10 text-brand-600 dark:text-brand-400" />
                  <p className="mt-3 text-base font-bold text-navy-900 dark:text-white">
                    Drag &amp; Drop PDF, DOCX, DOC, or TXT (Max 10 MB)
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Automatic OCR fallback for scanned resumes • Private encrypted vault
                  </p>
                  <Link
                    href={primaryHref}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    Upload Your Real Resume Now
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="space-y-3 text-sm">
                  <h3 className="font-bold text-navy-900 dark:text-white">
                    Structured Candidate Source-of-Truth Extracted:
                  </h3>
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <p className="text-xs font-semibold uppercase text-slate-400">Personal &amp; Contact</p>
                    <p className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                      Name, Email, Phone, Location, LinkedIn, Portfolio &amp; Website
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <p className="text-xs font-semibold uppercase text-slate-400">Professional History</p>
                    <p className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                      Summary, Job Titles, Employers, Exact Dates, Responsibilities, Quantified Achievements, Education, Certifications, Projects &amp; Languages
                    </p>
                  </div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    ✓ Editable verification step lets you fix any parsing errors before running analysis.
                  </p>
                </div>
              </div>
            )}

            {demoTab === 'analysis' && (
              <div className="grid gap-6 md:grid-cols-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Matched Requirements
                  </div>
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                    SQL, Python, Tableau, Stakeholder Reporting, 4+ Years Analytics Experience, B.Sc. Computer Science
                  </p>
                </div>
                <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4 dark:border-orange-900/50 dark:bg-orange-950/30">
                  <div className="flex items-center gap-2 font-bold text-orange-800 dark:text-orange-300">
                    <AlertTriangle className="h-4 w-4" />
                    Partially Matched
                  </div>
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                    <strong>Advanced Excel</strong>: Resume lists &ldquo;Excel reporting&rdquo;. Prompt asks if you used PivotTables, XLOOKUP, or Power Query.
                  </p>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 dark:border-red-900/50 dark:bg-red-950/30">
                  <div className="flex items-center gap-2 font-bold text-red-800 dark:text-red-300">
                    <XCircle className="h-4 w-4" />
                    Missing Requirement
                  </div>
                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                    <strong>dbt (Data Build Tool)</strong>: Never auto-inserted. Shows importance weight + 2-week practical learning path.
                  </p>
                </div>
              </div>
            )}

            {demoTab === 'rewrite' && (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-navy-950">
                  <span className="text-xs font-bold uppercase text-slate-500">Original Resume Bullet</span>
                  <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                    &ldquo;Responsible for managing sales and customers.&rdquo;
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
                  <span className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Evidence-Safe Optimized Bullet
                  </span>
                  <p className="mt-2 text-sm font-medium text-navy-900 dark:text-white">
                    &ldquo;Managed daily sales operations, maintained customer relationships and coordinated order processing.&rdquo;
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                    Notice: Clear action verbs &amp; ATS terminology without inventing fake revenue percentages!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4 & 5. ATS ANALYSIS FEATURES & KEYWORD OPTIMIZATION */}
      <section id="ats-features" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
                Deterministic Scoring + Semantic AI
              </span>
              <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
                Transparent Weighted ATS Analysis — Never a Random AI Guess
              </h2>
              <p className="mt-4 text-slate-600 dark:text-slate-300">
                Most tools ask an LLM to pick an arbitrary number. CareerMatch AI uses AI strictly to classify requirements and locate factual evidence, while deterministic application code calculates your weighted match score.
              </p>

              <div className="mt-6 space-y-3 text-sm">
                {[
                  ['Required Technical Skills', '25% default weight (configurable)'],
                  ['Relevant Work Experience', '25% default weight (role, seniority & years)'],
                  ['Responsibilities & Achievements', '20% default weight (impact alignment)'],
                  ['Education & Certifications', '10% default weight (mandatory vs preferred)'],
                  ['Preferred Qualifications', '10% default weight'],
                  ['Job-Specific Keywords', '10% default weight'],
                ].map(([label, detail]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-2.5 dark:border-slate-800"
                  >
                    <span className="font-semibold text-navy-900 dark:text-white">{label}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{detail}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Keyword Optimization Matrix */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-navy-900">
              <h3 className="text-lg font-bold text-navy-900 dark:text-white">
                4-Tier Keyword &amp; Qualification Gap Intelligence
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Every keyword is weighted by explicit wording, frequency, and role criticality.
              </p>

              <div className="mt-5 space-y-4">
                <div className="rounded-xl border-l-4 border-emerald-600 bg-slate-50 p-4 dark:bg-navy-950">
                  <p className="text-xs font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    A. Matched Keywords (Green)
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Verified in both your resume and the job posting, with direct section citations.
                  </p>
                </div>
                <div className="rounded-xl border-l-4 border-orange-500 bg-slate-50 p-4 dark:bg-navy-950">
                  <p className="text-xs font-bold uppercase text-orange-700 dark:text-orange-400">
                    B. Partially Matched Skills (Orange)
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Adjacent experience detected—prompts you to add concrete tools or examples if you genuinely have them.
                  </p>
                </div>
                <div className="rounded-xl border-l-4 border-red-600 bg-slate-50 p-4 dark:bg-navy-950">
                  <p className="text-xs font-bold uppercase text-red-700 dark:text-red-400">
                    C. Critical Missing Requirements (Red)
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Flags mandatory missing degrees, licenses, or core skills with honest framing and upskilling roadmaps.
                  </p>
                </div>
                <div className="rounded-xl border-l-4 border-brand-600 bg-slate-50 p-4 dark:bg-navy-950">
                  <p className="text-xs font-bold uppercase text-brand-700 dark:text-brand-400">
                    D. Additional Candidate Strengths
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Valuable differentiators in your background that set you apart during human recruiter review.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. AI RESUME BUILDER & TEMPLATES */}
      <section id="templates" className="border-t border-slate-100 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-navy-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
              AI Resume Builder &amp; Live Split-Pane Editor
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
              6 Clean, Recruiter-Approved &amp; Parser-Safe Styles
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              No parser-breaking tables, hidden text, decorative icon clutter, or keyword stuffing. Switch templates live and export to A4 or Letter.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {RESUME_TEMPLATES.map((tpl) => (
              <div
                key={tpl.slug}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-navy-900"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      <Layers className="h-3.5 w-3.5" />
                      Included Free
                    </span>
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: tpl.accentDefault }}
                      title="Template default accent"
                    />
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-navy-900 dark:text-white">{tpl.name}</h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{tpl.description}</p>
                </div>
                <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <strong className="text-slate-700 dark:text-slate-200">Best for:</strong> {tpl.bestFor}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. SAMPLE BEFORE-AND-AFTER RESUME */}
      <section id="before-after" className="py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
              Honest Optimization Example
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
              Before &amp; After: Stronger Relevance Without Inventing Facts
            </h2>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-sm font-bold text-slate-600 dark:text-slate-300">
                  BEFORE — Generic Uploaded Resume
                </span>
                <span className="rounded-full bg-orange-100 px-3 py-0.5 text-xs font-bold text-orange-800 dark:bg-orange-950 dark:text-orange-300">
                  Match: 58 / 100
                </span>
              </div>
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <p className="font-bold text-navy-900 dark:text-white">Summary</p>
                <p>&ldquo;Hardworking software developer looking for a good opportunity to grow my skills.&rdquo;</p>
                <p className="font-bold text-navy-900 dark:text-white">Experience — Backend Developer, Acme Tech (2022–2025)</p>
                <ul className="list-disc space-y-1.5 pl-4">
                  <li>Worked on Node.js APIs and PostgreSQL database queries for customer portal.</li>
                  <li>Helped fix slow queries and set up automated tests in GitHub.</li>
                  <li>Worked with frontend team on authentication and REST endpoints.</li>
                </ul>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-emerald-500/60 bg-white p-6 shadow-md dark:bg-navy-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  AFTER — Job-Aligned &amp; Factual Rewrite
                </span>
                <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  Match: 84 / 100
                </span>
              </div>
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                <p className="font-bold text-navy-900 dark:text-white">Professional Summary</p>
                <p>
                  &ldquo;Backend Software Developer with 3 years of experience engineering RESTful Node.js APIs, optimizing PostgreSQL database queries, implementing authentication workflows, and maintaining CI test pipelines.&rdquo;
                </p>
                <p className="font-bold text-navy-900 dark:text-white">Experience — Backend Developer, Acme Tech (2022–2025)</p>
                <ul className="list-disc space-y-1.5 pl-4">
                  <li>Engineered and maintained RESTful Node.js APIs and PostgreSQL queries supporting production customer portal workflows.</li>
                  <li>Diagnosed and refactored slow SQL queries while establishing automated regression testing in GitHub CI pipelines.</li>
                  <li>Collaborated cross-functionally with frontend engineers to deliver secure authentication and API integration endpoints.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. BENEFITS */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-navy-900/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold text-navy-900 dark:text-white">
              Everything You Need for an Honest, High-Impact Job Search
            </h2>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: ShieldCheck,
                title: 'Factual Consistency Guardrails',
                desc: 'Automated validator prevents invented metrics, employers, degrees, or certifications from entering your resume.',
              },
              {
                icon: FileText,
                title: 'Tailored Cover Letters',
                desc: 'Generate full or concise job-specific cover letters grounded solely in your verified achievements and target role.',
              },
              {
                icon: Award,
                title: 'Interview Prep & Gap Coaching',
                desc: 'Practice technical, behavioral, HR, and experience-gap questions with real-time feedback based on your actual background.',
              },
              {
                icon: Layers,
                title: 'Multi-Version Application Tracker',
                desc: 'Track every application from Interested to Offer alongside the exact resume version and match score used.',
              },
              {
                icon: Sparkles,
                title: 'Context-Aware Career Assistant',
                desc: 'Ask why a score is low, which skills to learn next, or how to frame transferable experience honestly.',
              },
              {
                icon: Lock,
                title: 'Enterprise-Grade Privacy',
                desc: 'Isolated workspaces, private encrypted storage, configurable retention, full JSON export, and one-click account deletion.',
              },
            ].map((b) => (
              <div
                key={b.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900"
              >
                <b.icon className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                <h3 className="mt-3 text-base font-bold text-navy-900 dark:text-white">{b.title}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. 100% FREE FULL ACCESS */}
      <section id="free-access" className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border-2 border-brand-600 bg-white p-8 shadow-xl dark:bg-navy-900 sm:p-10">
            <div className="text-center">
              <span className="inline-block rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                100% Free • Zero Payment Process • No Credit Card Required
              </span>
              <h2 className="mt-4 text-3xl font-extrabold text-navy-900 dark:text-white">
                Every CareerMatch AI Feature Unlocked for Free
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {FREE_FULL_ACCESS_PLAN.tagline}
              </p>
            </div>

            <ul className="mt-8 grid gap-3 text-xs text-slate-700 dark:text-slate-200 sm:grid-cols-2">
              {FREE_FULL_ACCESS_PLAN.features.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-navy-950"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 text-center">
              <Link
                href={primaryHref}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-8 py-3.5 text-sm font-semibold text-white shadow-md hover:opacity-95"
              >
                {isAuthenticated ? 'Open Your Free Workspace' : 'Create Free Account & Start Analyzing'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. GENUINE TESTIMONIALS / VERIFIED USER FEEDBACK */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-16 dark:border-slate-800 dark:bg-navy-900/40">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
              Verified Candidate Feedback Policy
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">
              Community Reviews &amp; Authenticity Commitment
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              We never display synthetic or stock-photo testimonials. Only verified reviews submitted by registered CareerMatch AI users appear here.
            </p>
          </div>

          {verifiedFeedback.length > 0 ? (
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {verifiedFeedback.map((fb) => (
                <div
                  key={fb.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900"
                >
                  <p className="text-sm italic text-slate-700 dark:text-slate-300">&ldquo;{fb.comment}&rdquo;</p>
                  <div className="mt-4 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <p className="font-bold text-navy-900 dark:text-white">{fb.authorName}</p>
                    <p className="text-slate-500">{fb.authorRole} • Verified User</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-navy-900">
              <ShieldCheck className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-navy-900 dark:text-white">
                No fabricated testimonials — ever.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Sign in and complete your first resume analysis to submit a verified candidate review from your dashboard settings.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 11. FAQ */}
      <section id="faq" className="py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600 dark:text-brand-400">
              Frequently Asked Questions
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
              Clear Answers on Scoring, Privacy &amp; Exports
            </h2>
          </div>

          <div className="mt-10 space-y-3">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-navy-900"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold text-navy-900 dark:text-white"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 12. FOOTER */}
      <footer className="border-t border-slate-200 bg-navy-900 py-12 text-slate-300 dark:border-slate-800 dark:bg-navy-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <BrandLogo size="md" lightText />
              <p className="mt-2 text-xs text-slate-400">
                Your Experience. Your Potential. Your Perfect Resume.
              </p>
              <p className="mt-4 max-w-md text-xs leading-relaxed text-slate-400">
                {ATS_DISCLAIMER_NOTE} CareerMatch AI never fabricates experience, credentials, or employment history.
              </p>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Platform</h4>
              <ul className="mt-3 space-y-2 text-xs">
                <li><a href="#ats-features" className="hover:text-white">ATS Match Engine</a></li>
                <li><a href="#templates" className="hover:text-white">Resume Templates</a></li>
                <li><a href="#free-access" className="hover:text-white">100% Free Access</a></li>
                <li><Link href="/login" className="hover:text-white">Candidate Login</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Privacy &amp; Trust</h4>
              <ul className="mt-3 space-y-2 text-xs">
                <li>Private Encrypted Document Vault</li>
                <li>Zero Model Training on User Resumes</li>
                <li>Configurable Retention &amp; Instant Deletion</li>
                <li>Full JSON Account Data Portability</li>
              </ul>
            </div>
          </div>
          <div className="mt-10 border-t border-slate-800 pt-6 text-center text-xs text-slate-400">
            © {new Date().getFullYear()} CareerMatch AI • <strong className="text-white">Created by Jobaer</strong> • 100% Free Professional Resume Analysis Platform.
          </div>
        </div>
      </footer>
    </div>
  );
}
