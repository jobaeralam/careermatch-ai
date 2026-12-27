'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BarChart3,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Sliders,
  ArrowRight,
  ShieldAlert,
  BookOpen,
  Check,
  X,
  PenTool,
} from 'lucide-react';
import { ScoreGauge } from '@/components/ui/score-gauge';
import {
  ATS_DISCLAIMER_NOTE,
  DEFAULT_SCORING_WEIGHTS,
  type EducationCertComparison,
  type ExperienceComparisonItem,
  type FactualChangeRecord,
  type ScoringWeights,
} from '@/types/domain';
import { formatDate, getScoreColorClasses } from '@/lib/utils';

interface AnalysisDetail {
  id: string;
  overallScore: number;
  beforeScore: number | null;
  technicalScore: number;
  experienceScore: number;
  educationScore: number;
  certificationScore: number;
  responsibilityScore: number;
  keywordScore: number;
  industryScore: number;
  mandatoryMissingWarning: boolean;
  missingMandatoryItems: string[];
  weightsConfig: ScoringWeights;
  experienceBreakdown: ExperienceComparisonItem[];
  educationBreakdown: EducationCertComparison;
  changeDiff: FactualChangeRecord[];
  resumeVersionId: string | null;
  resume: { id: string; title: string; isOriginal: boolean };
  jobDescription: { id: string; title: string; company: string | null };
  keywordMatches: Array<{
    id: string;
    classification: 'MATCHED' | 'PARTIAL' | 'MISSING' | 'ADDITIONAL_RESUME';
    importance: string;
    jdContext: string | null;
    resumeEvidence: string | null;
    whyItMatters: string;
    honestRecommendation: string;
    learningPath: string | null;
    keyword: { displayText: string; category: string };
  }>;
  recommendations: Array<{
    id: string;
    category: string;
    priority: string;
    isFactual: boolean;
    currentContent: string;
    problemIdentified: string;
    suggestedImprovement: string;
    reason: string;
    expectedImpact: string;
    evidenceNeeded: string | null;
    status: string;
    userEditedContent: string | null;
  }>;
  createdAt: string;
}

function AnalyzeWorkspaceInner() {
  const searchParams = useSearchParams();
  const initialAnalysisId = searchParams.get('analysisId');
  const initialResumeId = searchParams.get('resumeId') || '';
  const initialJobId = searchParams.get('jobId') || '';

  const [resumes, setResumes] = useState<Array<{ id: string; title: string }>>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; title: string; company: string | null }>>([]);
  const [history, setHistory] = useState<Array<{
    id: string;
    overallScore: number;
    beforeScore: number | null;
    createdAt: string;
    resume: { title: string };
    jobDescription: { title: string; company: string | null };
  }>>([]);

  const [selectedResumeId, setSelectedResumeId] = useState(initialResumeId);
  const [selectedJobId, setSelectedJobId] = useState(initialJobId);
  const [weights, setWeights] = useState<ScoringWeights>(DEFAULT_SCORING_WEIGHTS);
  const [showWeights, setShowWeights] = useState(false);

  const [running, setRunning] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [detail, setDetail] = useState<AnalysisDetail | null>(null);
  const [kwTab, setKwTab] = useState<'MATCHED' | 'PARTIAL' | 'MISSING' | 'ADDITIONAL_RESUME'>('MISSING');
  const [additionalEvidence, setAdditionalEvidence] = useState('');
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [editingRecText, setEditingRecText] = useState('');

  const loadAnalysisById = useCallback(async (id: string) => {
    const res = await fetch(`/api/v1/analyses/${id}`);
    const json = await res.json();
    if (res.ok && json.analysis) {
      setDetail(json.analysis);
      if (json.analysis.weightsConfig?.requiredTechnicalSkills !== undefined) {
        setWeights(json.analysis.weightsConfig);
      }
    }
  }, []);

  const loadInitialLists = useCallback(async () => {
    const [rRes, jRes, aRes] = await Promise.all([
      fetch('/api/v1/resumes'),
      fetch('/api/v1/jobs'),
      fetch('/api/v1/analyses'),
    ]);
    const [rJson, jJson, aJson] = await Promise.all([
      rRes.json(),
      jRes.json(),
      aRes.json(),
    ]);

    if (rJson.resumes) {
      setResumes(rJson.resumes);
      if (!initialResumeId && rJson.resumes[0]) {
        setSelectedResumeId(rJson.resumes[0].id);
      }
    }
    if (jJson.jobs) {
      setJobs(jJson.jobs);
      if (!initialJobId && jJson.jobs[0]) {
        setSelectedJobId(jJson.jobs[0].id);
      }
    }
    if (aJson.analyses) {
      setHistory(aJson.analyses);
      if (initialAnalysisId) {
        await loadAnalysisById(initialAnalysisId);
      } else if (aJson.analyses[0] && !initialResumeId && !initialJobId) {
        await loadAnalysisById(aJson.analyses[0].id);
      }
    }
  }, [initialAnalysisId, initialJobId, initialResumeId, loadAnalysisById]);

  useEffect(() => {
    loadInitialLists();
  }, [loadInitialLists]);

  const handleRunAnalysis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResumeId || !selectedJobId) {
      setError('Select both a resume and a target job description.');
      return;
    }
    setError(null);
    setNotice(null);
    setRunning(true);
    try {
      const res = await fetch('/api/v1/analyses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeId: selectedResumeId,
          jobDescriptionId: selectedJobId,
          weights,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Analysis failed.');
      } else {
        await loadAnalysisById(json.analysisId);
        const hRes = await fetch('/api/v1/analyses');
        const hJson = await hRes.json();
        if (hJson.analyses) setHistory(hJson.analyses);
      }
    } catch {
      setError('Network error during ATS analysis.');
    } finally {
      setRunning(false);
    }
  };

  const handleRecalculateWeights = async () => {
    if (!detail) return;
    const res = await fetch(`/api/v1/analyses/${detail.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ weights }),
    });
    if (res.ok) {
      await loadAnalysisById(detail.id);
      setNotice('Recalculated deterministic weighted scores.');
    }
  };

  const handleRecommendationAction = async (
    recId: string,
    status: 'ACCEPTED' | 'REJECTED' | 'EDITED',
    userEditedContent?: string
  ) => {
    const res = await fetch(`/api/v1/recommendations/${recId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, userEditedContent }),
    });
    if (res.ok && detail) {
      setEditingRecId(null);
      await loadAnalysisById(detail.id);
    }
  };

  const handleOptimizeAndRescore = async () => {
    if (!detail) return;
    setError(null);
    setNotice(null);
    setOptimizing(true);
    try {
      const res = await fetch(`/api/v1/analyses/${detail.id}/optimize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ additionalEvidence }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Optimization failed.');
      } else {
        setNotice(
          `Created new job-specific optimized resume! Match improved from ${Math.round(
            json.beforeScore
          )}/100 to ${Math.round(json.afterScore)}/100 without altering your original resume.`
        );
        await loadAnalysisById(json.optimizedAnalysisId);
        const hRes = await fetch('/api/v1/analyses');
        const hJson = await hRes.json();
        if (hJson.analyses) setHistory(hJson.analyses);
      }
    } catch {
      setError('Network error during resume optimization.');
    } finally {
      setOptimizing(false);
    }
  };

  const kwCounts = {
    MATCHED: detail?.keywordMatches.filter((k) => k.classification === 'MATCHED').length || 0,
    PARTIAL: detail?.keywordMatches.filter((k) => k.classification === 'PARTIAL').length || 0,
    MISSING: detail?.keywordMatches.filter((k) => k.classification === 'MISSING').length || 0,
    ADDITIONAL_RESUME:
      detail?.keywordMatches.filter((k) => k.classification === 'ADDITIONAL_RESUME').length || 0,
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          ATS Resume Analysis &amp; Factual Optimization Engine
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {ATS_DISCLAIMER_NOTE}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* Analysis Selector Form */}
      <form
        onSubmit={handleRunAnalysis}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900"
      >
        <div className="grid gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              1. Select Candidate Resume
            </label>
            {resumes.length === 0 ? (
              <Link
                href="/dashboard/resumes"
                className="mt-1 block rounded-xl border border-dashed border-brand-400 px-3 py-2 text-xs font-semibold text-brand-600"
              >
                + Upload a Resume First →
              </Link>
            ) : (
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-navy-950"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              2. Select Target Job Description
            </label>
            {jobs.length === 0 ? (
              <Link
                href="/dashboard/jobs"
                className="mt-1 block rounded-xl border border-dashed border-emerald-400 px-3 py-2 text-xs font-semibold text-emerald-600"
              >
                + Add a Job Description First →
              </Link>
            ) : (
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-medium dark:border-slate-700 dark:bg-navy-950"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} {j.company ? `— ${j.company}` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex gap-2 md:col-span-2">
            <button
              type="button"
              onClick={() => setShowWeights(!showWeights)}
              title="Configure Scoring Weights"
              className="rounded-xl border border-slate-300 px-3 py-2.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              <Sliders className="h-4 w-4" />
            </button>
            <button
              type="submit"
              disabled={running || resumes.length === 0 || jobs.length === 0}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
            >
              <BarChart3 className="h-4 w-4" />
              {running ? 'Analyzing...' : 'Analyze'}
            </button>
          </div>
        </div>

        {/* Configurable Weighted Scoring Model Sliders */}
        {showWeights && (
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-navy-900 dark:text-white">
                Configurable Weighted Scoring Model (Default: 25 / 25 / 20 / 10 / 10 / 10)
              </span>
              {detail && (
                <button
                  type="button"
                  onClick={handleRecalculateWeights}
                  className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-semibold text-white"
                >
                  Apply Weights to Current Report
                </button>
              )}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {(
                [
                  ['requiredTechnicalSkills', 'Technical Skills'],
                  ['relevantExperience', 'Experience'],
                  ['responsibilitiesAndAchievements', 'Responsibilities'],
                  ['educationAndCertifications', 'Education & Certs'],
                  ['preferredSkills', 'Preferred Skills'],
                  ['jobSpecificKeywords', 'Job Keywords'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {label}: {weights[key]}%
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    step={5}
                    value={weights[key]}
                    onChange={(e) =>
                      setWeights({ ...weights, [key]: Number(e.target.value) })
                    }
                    className="mt-1 w-full accent-brand-600"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* Detailed Analysis Results */}
      {detail && (
        <div className="space-y-8">
          {/* Warning Banner when Mandatory Requirement is Missing */}
          {detail.mandatoryMissingWarning && (
            <div className="flex items-start gap-3 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-xs text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <p className="font-extrabold">
                  Mandatory Qualification Gap Detected — Score Honestly Capped
                </p>
                <p className="mt-0.5">
                  The following high-importance required qualifications are not evidenced in your resume:{' '}
                  <strong>{detail.missingMandatoryItems.join(' • ')}</strong>. CareerMatch AI never hides missing mandatory qualifications or fabricates credentials to force a 100% score.
                </p>
              </div>
            </div>
          )}

          {/* Score Overview + 7 Sub-Scores */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  Deterministic ATS Match Report
                </span>
                <h2 className="text-xl font-extrabold text-navy-900 dark:text-white">
                  {detail.jobDescription.title}
                  {detail.jobDescription.company ? ` — ${detail.jobDescription.company}` : ''}
                </h2>
                <p className="text-xs text-slate-500">
                  Evaluated Resume: <strong>{detail.resume.title}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {detail.beforeScore !== null && (
                  <span className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                    Before: {Math.round(detail.beforeScore)}/100 → After:{' '}
                    {Math.round(detail.overallScore)}/100
                  </span>
                )}
                {detail.resumeVersionId && (
                  <Link
                    href={`/dashboard/editor/${detail.resumeVersionId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-brand-600"
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    Open in Live Resume Editor &amp; Export
                  </Link>
                )}
              </div>
            </div>

            <div className="mt-6 grid items-center gap-8 lg:grid-cols-12">
              <div className="flex flex-col items-center lg:col-span-4">
                <ScoreGauge score={detail.overallScore} size={172} strokeWidth={14} />
                <p className="mt-3 text-center text-[11px] text-slate-500">
                  {ATS_DISCLAIMER_NOTE}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
                {[
                  { label: '1. Technical Skill Match', score: detail.technicalScore },
                  { label: '2. Experience Match', score: detail.experienceScore },
                  { label: '3. Education Match', score: detail.educationScore },
                  { label: '4. Certification Match', score: detail.certificationScore },
                  { label: '5. Responsibility Match', score: detail.responsibilityScore },
                  { label: '6. Keyword Alignment', score: detail.keywordScore },
                  { label: '7. Industry & Competency Fit', score: detail.industryScore },
                ].map((dim) => {
                  const pal = getScoreColorClasses(dim.score);
                  return (
                    <div
                      key={dim.label}
                      className="rounded-xl border border-slate-100 p-3.5 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-navy-900 dark:text-white">{dim.label}</span>
                        <span className={pal.text}>{Math.round(dim.score)}%</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(0, Math.min(100, dim.score))}%`,
                            backgroundColor: pal.stroke,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4-Tier Keyword Matching & Gap Analysis */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-extrabold text-navy-900 dark:text-white">
                  Keyword Matching &amp; Gap Intelligence
                </h3>
                <p className="text-xs text-slate-500">
                  Unsupported keywords are never inserted automatically—review honest recommendations and learning paths below.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['MISSING', `Missing (${kwCounts.MISSING})`, 'border-red-300 text-red-700'],
                    ['PARTIAL', `Partial (${kwCounts.PARTIAL})`, 'border-orange-300 text-orange-700'],
                    ['MATCHED', `Matched (${kwCounts.MATCHED})`, 'border-emerald-300 text-emerald-700'],
                    [
                      'ADDITIONAL_RESUME',
                      `Extra Strengths (${kwCounts.ADDITIONAL_RESUME})`,
                      'border-brand-300 text-brand-700',
                    ],
                  ] as const
                ).map(([tab, label, style]) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setKwTab(tab)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      kwTab === tab
                        ? 'bg-navy-800 text-white dark:bg-brand-600'
                        : `bg-white dark:bg-navy-950 ${style}`
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {detail.keywordMatches
                .filter((k) => k.classification === kwTab)
                .map((kw) => (
                  <div
                    key={kw.id}
                    className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {kw.classification === 'MATCHED' && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        )}
                        {kw.classification === 'PARTIAL' && (
                          <AlertTriangle className="h-4 w-4 text-orange-500" />
                        )}
                        {kw.classification === 'MISSING' && (
                          <XCircle className="h-4 w-4 text-red-600" />
                        )}
                        <span className="text-sm font-bold text-navy-900 dark:text-white">
                          {kw.keyword.displayText}
                        </span>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                        {kw.importance}
                      </span>
                    </div>

                    <p className="mt-2 text-slate-600 dark:text-slate-300">
                      <strong>Why it matters:</strong> {kw.whyItMatters}
                    </p>
                    {kw.resumeEvidence && (
                      <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                        <strong>Resume evidence:</strong> {kw.resumeEvidence}
                      </p>
                    )}
                    <p className="mt-1.5 text-slate-700 dark:text-slate-200">
                      <strong>Honest recommendation:</strong> {kw.honestRecommendation}
                    </p>
                    {kw.learningPath && (
                      <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-brand-50/70 p-2 text-[11px] text-brand-800 dark:bg-brand-950/30 dark:text-brand-300">
                        <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          <strong>Learning Path:</strong> {kw.learningPath}
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              {detail.keywordMatches.filter((k) => k.classification === kwTab).length === 0 && (
                <p className="col-span-2 py-4 text-center text-xs text-slate-500">
                  No keywords in this category for the current analysis.
                </p>
              )}
            </div>
          </div>

          {/* Experience Match + Education & Certification Analysis */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900 lg:col-span-7">
              <h3 className="text-base font-extrabold text-navy-900 dark:text-white">
                Role-by-Role Experience &amp; Transferable Skill Analysis
              </h3>
              <div className="mt-4 space-y-3">
                {detail.experienceBreakdown.map((role, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-navy-900 dark:text-white">
                        {role.roleTitle} — {role.company} ({role.durationLabel})
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          role.matchLevel === 'STRONG'
                            ? 'bg-emerald-100 text-emerald-800'
                            : role.matchLevel === 'PARTIAL'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {role.matchLevel} MATCH ({role.relevanceScore}%)
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-600 dark:text-slate-300">{role.explanation}</p>
                    {role.matchedSkills?.length > 0 && (
                      <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                        <strong>Matched target skills:</strong> {role.matchedSkills.join(', ')}
                      </p>
                    )}
                    {role.transferableSkills?.length > 0 && (
                      <p className="mt-1 text-slate-500">
                        <strong>Transferable skills:</strong> {role.transferableSkills.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900 lg:col-span-5">
              <h3 className="text-base font-extrabold text-navy-900 dark:text-white">
                Education &amp; Certification Verification
              </h3>
              <div className="mt-4 space-y-3 text-xs">
                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <p className="font-bold text-navy-900 dark:text-white">
                    Education Status: {detail.educationBreakdown.educationMatchLevel}
                  </p>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">
                    {detail.educationBreakdown.educationNote}
                  </p>
                  <p className="mt-2 text-slate-500">
                    <strong>Required:</strong>{' '}
                    {detail.educationBreakdown.requiredEducation?.join('; ') || 'Not specified'}
                  </p>
                  <p className="mt-1 text-slate-500">
                    <strong>Your Resume:</strong>{' '}
                    {detail.educationBreakdown.candidateEducation?.join('; ') || 'None listed'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                  <p className="font-bold text-navy-900 dark:text-white">Certifications</p>
                  <p className="mt-1 text-slate-500">
                    <strong>Existing:</strong>{' '}
                    {detail.educationBreakdown.existingCertifications?.join(', ') || 'None listed'}
                  </p>
                  <p className="mt-1 text-red-700 dark:text-red-400">
                    <strong>Missing Mandatory:</strong>{' '}
                    {detail.educationBreakdown.missingMandatoryCertifications?.join(', ') || 'None'}
                  </p>
                  <p className="mt-1 text-orange-700 dark:text-orange-400">
                    <strong>Missing Preferred:</strong>{' '}
                    {detail.educationBreakdown.missingPreferredCertifications?.join(', ') || 'None'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Personalized AI Recommendation Engine (Accept / Edit / Reject) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900">
            <h3 className="text-base font-extrabold text-navy-900 dark:text-white">
              Prioritized Recommendations ({detail.recommendations.length})
            </h3>
            <p className="text-xs text-slate-500">
              Separates directly verifiable factual rewrites from optional evidence prompts. Accept, reject, or supply factual context before generating your optimized resume.
            </p>

            <div className="mt-4 space-y-3">
              {detail.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          rec.priority === 'CRITICAL'
                            ? 'bg-red-100 text-red-800'
                            : rec.priority === 'HIGH'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-brand-100 text-brand-800'
                        }`}
                      >
                        {rec.priority}
                      </span>
                      <span className="font-bold text-navy-900 dark:text-white">
                        {rec.category}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 dark:bg-navy-800 dark:text-slate-300">
                        {rec.isFactual ? 'Factual Rewrite' : 'Optional Candidate Evidence Prompt'}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold uppercase text-slate-500">
                      Status: {rec.status}
                    </span>
                  </div>

                  <p className="mt-2 text-slate-600 dark:text-slate-300">
                    <strong>Problem:</strong> {rec.problemIdentified}
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-navy-950">
                      <span className="text-[10px] font-bold uppercase text-slate-400">
                        Current Resume Content
                      </span>
                      <p className="mt-1 text-slate-700 dark:text-slate-300">{rec.currentContent}</p>
                    </div>
                    <div className="rounded-lg bg-emerald-50/60 p-2.5 dark:bg-emerald-950/30">
                      <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                        Suggested Improvement
                      </span>
                      <p className="mt-1 font-medium text-navy-900 dark:text-white">
                        {rec.userEditedContent || rec.suggestedImprovement}
                      </p>
                    </div>
                  </div>

                  {rec.evidenceNeeded && (
                    <p className="mt-2 text-[11px] text-orange-700 dark:text-orange-300">
                      <strong>Evidence needed from you:</strong> {rec.evidenceNeeded}
                    </p>
                  )}

                  {editingRecId === rec.id ? (
                    <div className="mt-3 flex gap-2">
                      <input
                        value={editingRecText}
                        onChange={(e) => setEditingRecText(e.target.value)}
                        placeholder="Enter your truthful verified wording or evidence..."
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleRecommendationAction(rec.id, 'EDITED', editingRecText)
                        }
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleRecommendationAction(rec.id, 'ACCEPTED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <Check className="h-3 w-3" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecId(rec.id);
                          setEditingRecText(rec.userEditedContent || rec.suggestedImprovement);
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50 dark:border-slate-700"
                      >
                        Edit / Supply Evidence
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecommendationAction(rec.id, 'REJECTED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-50"
                      >
                        <X className="h-3 w-3" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Factual AI Resume Optimizer & Before/After Diff */}
          <div className="rounded-2xl border-2 border-brand-500/50 bg-gradient-to-br from-white to-brand-50/30 p-6 shadow-md dark:from-navy-900 dark:to-brand-950/20">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  Evidence-Validated Resume Optimizer
                </span>
                <h3 className="text-lg font-extrabold text-navy-900 dark:text-white">
                  Generate Job-Specific Optimized Resume &amp; Re-Score
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Creates a new job-aligned resume version (preserving your original untouched), validates every number and skill against your verified profile, and runs a complete Before-vs-After ATS score comparison.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOptimizeAndRescore}
                disabled={optimizing}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-3 text-xs font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {optimizing ? 'Optimizing & Validating Facts...' : 'Optimize Resume & Re-Run Score'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Optional: Supply Additional Real Experience or Unlisted Tools You Genuinely Possess
              </label>
              <textarea
                rows={2}
                value={additionalEvidence}
                onChange={(e) => setAdditionalEvidence(e.target.value)}
                placeholder="Example: 'I also built PivotTables and Power Query reports in my current analyst role, and used Docker for local PostgreSQL testing.'"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>

            {detail.changeDiff && detail.changeDiff.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Traceable Evidence Diff ({detail.changeDiff.length} Verified Changes Applied)
                </h4>
                <div className="mt-3 space-y-2.5">
                  {detail.changeDiff.map((ch) => (
                    <div
                      key={ch.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-navy-950"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-navy-900 dark:text-white">{ch.section}</span>
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          Source: {ch.evidenceSource}
                        </span>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <p className="rounded bg-slate-50 p-2 text-slate-500 dark:bg-navy-900">
                          <strong>Before:</strong> {ch.originalText}
                        </p>
                        <p className="rounded bg-emerald-50/70 p-2 font-medium text-navy-900 dark:bg-emerald-950/40 dark:text-white">
                          <strong>After:</strong> {ch.optimizedText}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Analysis History Table */}
      <div
        id="history"
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900"
      >
        <h3 className="text-base font-bold text-navy-900 dark:text-white">
          Analysis History ({history.length})
        </h3>
        {history.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No past analyses recorded yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => loadAnalysisById(h.id)}
                className="flex w-full items-center justify-between py-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-navy-800/50"
              >
                <div>
                  <p className="font-bold text-navy-900 dark:text-white">
                    {h.jobDescription.title}
                    {h.jobDescription.company ? ` — ${h.jobDescription.company}` : ''}
                  </p>
                  <p className="text-slate-500">
                    Resume: {h.resume.title} • {formatDate(h.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {h.beforeScore !== null && (
                    <span className="text-[11px] text-slate-400">
                      {Math.round(h.beforeScore)} →
                    </span>
                  )}
                  <span className="rounded-full bg-navy-50 px-3 py-1 font-bold text-navy-900 dark:bg-navy-800 dark:text-white">
                    {Math.round(h.overallScore)}/100
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs">Loading ATS analysis workspace...</div>}>
      <AnalyzeWorkspaceInner />
    </Suspense>
  );
}
