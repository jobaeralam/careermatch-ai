import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Upload,
  FileSearch,
  PenTool,
  Sparkles,
  Mail,
  History,
  FileText,
  Briefcase,
  BarChart3,
  Download,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { currentPeriodKey, formatDate, getScoreColorClasses } from '@/lib/utils';
import { ATS_DISCLAIMER_NOTE } from '@/types/domain';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const auth = await getCurrentAuth();
  if (!auth) redirect('/login');

  const prisma = await getDb();
  const userId = auth.user.id;
  const periodKey = currentPeriodKey();

  const [
    totalResumes,
    totalJds,
    analyses,
    recentJds,
    versions,
    downloads,
    monthlyAnalysesUsed,
    monthlyPdfExportsUsed,
    allScores,
  ] = await Promise.all([
    prisma.resume.count({ where: { userId, isArchived: false } }),
    prisma.jobDescription.count({ where: { userId } }),
    prisma.resumeAnalysis.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: {
        resume: { select: { id: true, title: true } },
        jobDescription: { select: { id: true, title: true, company: true } },
      },
    }),
    prisma.jobDescription.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, title: true, company: true, createdAt: true },
    }),
    prisma.resumeVersion.findMany({
      where: { resume: { userId } },
      orderBy: { updatedAt: 'desc' },
      take: 6,
      select: {
        id: true,
        versionNumber: true,
        label: true,
        templateSlug: true,
        updatedAt: true,
        resume: { select: { title: true } },
      },
    }),
    prisma.usageRecord.findMany({
      where: {
        userId,
        action: { in: ['PDF_EXPORT', 'DOCX_EXPORT'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { id: true, action: true, createdAt: true },
    }),
    prisma.usageRecord.count({
      where: { userId, action: 'JD_ANALYSIS', periodKey },
    }),
    prisma.usageRecord.count({
      where: { userId, action: 'PDF_EXPORT', periodKey },
    }),
    prisma.resumeAnalysis.aggregate({
      where: { userId },
      _avg: { overallScore: true },
      _count: { _all: true },
    }),
  ]);

  const avgScore = Math.round(allScores._avg.overallScore ?? 0);
  const totalAnalysesCount = allScores._count._all;

  const quickActions = [
    {
      href: '/dashboard/resumes',
      icon: Upload,
      title: 'Upload Resume',
      desc: 'PDF, DOCX, TXT or scanned OCR',
      accent: 'text-brand-600 bg-brand-50 dark:bg-brand-950/50 dark:text-brand-400',
    },
    {
      href: '/dashboard/jobs',
      icon: FileSearch,
      title: 'Analyze Job Description',
      desc: 'Paste or upload target requirements',
      accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400',
    },
    {
      href: '/dashboard/builder',
      icon: PenTool,
      title: 'Build New Resume',
      desc: 'Live preview & 6 ATS-clean styles',
      accent: 'text-navy-700 bg-navy-50 dark:bg-navy-800 dark:text-slate-200',
    },
    {
      href: '/dashboard/analyze',
      icon: Sparkles,
      title: 'Optimize Existing Resume',
      desc: 'Match, rewrite & compare scores',
      accent: 'text-orange-600 bg-orange-50 dark:bg-orange-950/50 dark:text-orange-400',
    },
    {
      href: '/dashboard/cover-letters',
      icon: Mail,
      title: 'Create Cover Letter',
      desc: 'Grounded job-specific letters',
      accent: 'text-brand-700 bg-brand-50 dark:bg-brand-950/50 dark:text-brand-400',
    },
    {
      href: '/dashboard/analyze#history',
      icon: History,
      title: 'View Analysis History',
      desc: 'Inspect past scores & gap reports',
      accent: 'text-slate-700 bg-slate-100 dark:bg-navy-800 dark:text-slate-300',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Greeting & Disclaimer Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
            Welcome back, {auth.user.name}
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {ATS_DISCLAIMER_NOTE}
          </p>
        </div>
        <Link
          href="/dashboard/analyze"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
        >
          Analyze Resume vs. Job
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Total Resumes Created</span>
            <FileText className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
            {totalResumes}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Unlimited original &amp; job-optimized resumes
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Job Descriptions Analyzed</span>
            <Briefcase className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
            {totalAnalysesCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {totalJds} saved job description(s) in library
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Average ATS Match Score</span>
            <BarChart3 className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
            {totalAnalysesCount > 0 ? `${avgScore}/100` : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Deterministic weighted evidence alignment
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Monthly Activity ({periodKey})</span>
            <Layers className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
            100% Free Full Access
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {monthlyAnalysesUsed} analyses • {monthlyPdfExportsUsed} PDF exports this month
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Quick Actions
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((qa) => (
            <Link
              key={qa.title}
              href={qa.href}
              className="group flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand-400 hover:shadow-sm dark:border-slate-800 dark:bg-navy-900"
            >
              <div className={`rounded-xl p-2.5 ${qa.accent}`}>
                <qa.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-navy-900 group-hover:text-brand-600 dark:text-white dark:group-hover:text-brand-400">
                  {qa.title}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{qa.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Resume Analyses + Saved Job Descriptions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">
              Recent Resume Analyses
            </h2>
            <Link
              href="/dashboard/analyze"
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Run New Analysis →
            </Link>
          </div>

          {analyses.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
              No resume analyses yet. Upload your resume and paste a target job description to calculate your first transparent match score.
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {analyses.map((a) => {
                const badge = getScoreColorClasses(a.overallScore);
                return (
                  <Link
                    key={a.id}
                    href={`/dashboard/analyze?analysisId=${a.id}`}
                    className="flex items-center justify-between py-3 transition hover:bg-slate-50/70 dark:hover:bg-navy-800/40"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-bold text-navy-900 dark:text-white">
                        {a.jobDescription.title}
                        {a.jobDescription.company ? ` — ${a.jobDescription.company}` : ''}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        Resume: {a.resume.title} • {formatDate(a.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${badge.bg} ${badge.text} ${badge.border}`}
                    >
                      {Math.round(a.overallScore)}/100
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">
              Saved Job Descriptions
            </h2>
            <Link
              href="/dashboard/jobs"
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Manage All →
            </Link>
          </div>

          {recentJds.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800">
              No saved job descriptions yet.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {recentJds.map((jd) => (
                <Link
                  key={jd.id}
                  href={`/dashboard/jobs?id=${jd.id}`}
                  className="block rounded-xl border border-slate-100 p-3 hover:border-brand-300 dark:border-slate-800"
                >
                  <p className="text-xs font-bold text-navy-900 dark:text-white">{jd.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {jd.company || 'Company not specified'} • {formatDate(jd.createdAt)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Resume Versions + Download History */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Resume Versions</h2>
            <Link
              href="/dashboard/builder"
              className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
            >
              Open Builder →
            </Link>
          </div>
          {versions.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Upload or build a resume to start tracking editable versions.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {versions.map((v) => (
                <Link
                  key={v.id}
                  href={`/dashboard/editor/${v.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs hover:border-brand-300 dark:border-slate-800"
                >
                  <div>
                    <span className="font-bold text-navy-900 dark:text-white">
                      {v.resume.title} — v{v.versionNumber} ({v.label})
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Template: {v.templateSlug} • Updated {formatDate(v.updatedAt)}
                    </span>
                  </div>
                  <span className="font-semibold text-brand-600 dark:text-brand-400">Edit →</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Download History</h2>
            <Download className="h-4 w-4 text-slate-400" />
          </div>
          {downloads.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500">
              Exported PDF and DOCX resumes will appear here with timestamps.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {downloads.map((dl) => (
                <div
                  key={dl.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs dark:border-slate-800"
                >
                  <span className="font-semibold text-navy-900 dark:text-white">
                    {dl.action === 'PDF_EXPORT' ? 'PDF Resume Export' : 'Editable DOCX Export'}
                  </span>
                  <span className="text-slate-500">{formatDate(dl.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
