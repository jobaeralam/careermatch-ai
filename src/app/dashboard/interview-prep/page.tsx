'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Sparkles, CheckCircle2 } from 'lucide-react';

interface InterviewQuestionItem {
  id: string;
  category: string;
  question: string;
  modelAnswerOutline: string;
  evidenceUsed: string | null;
  userPracticeAnswer: string | null;
  aiFeedback: string | null;
  practiceScore: number | null;
}

export default function InterviewPrepPage() {
  const [resumes, setResumes] = useState<Array<{ id: string; title: string }>>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; title: string; company: string | null }>>([]);
  const [resumeId, setResumeId] = useState('');
  const [jobId, setJobId] = useState('');

  const [questions, setQuestions] = useState<InterviewQuestionItem[]>([]);
  const [practiceDrafts, setPracticeDrafts] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQuestions = useCallback(async () => {
    const [rRes, jRes, qRes] = await Promise.all([
      fetch('/api/v1/resumes'),
      fetch('/api/v1/jobs'),
      fetch('/api/v1/interview-prep'),
    ]);
    const [rJson, jJson, qJson] = await Promise.all([rRes.json(), jRes.json(), qRes.json()]);
    if (rJson.resumes) {
      setResumes(rJson.resumes);
      if (rJson.resumes[0]) setResumeId(rJson.resumes[0].id);
    }
    if (jJson.jobs) {
      setJobs(jJson.jobs);
      if (jJson.jobs[0]) setJobId(jJson.jobs[0].id);
    }
    if (qJson.questions) {
      setQuestions(qJson.questions);
    }
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    const res = await fetch('/api/v1/interview-prep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resumeId, jobDescriptionId: jobId }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Could not generate interview questions.');
    } else {
      await loadQuestions();
    }
    setGenerating(false);
  };

  const handleSubmitPractice = async (questionId: string) => {
    const text = practiceDrafts[questionId] || '';
    setEvaluatingId(questionId);
    setError(null);
    const res = await fetch('/api/v1/interview-prep', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'PRACTICE',
        questionId,
        practiceAnswer: text,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Feedback evaluation failed.');
    } else {
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? json.question : q))
      );
    }
    setEvaluatingId(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          Interview Preparation Studio &amp; Practice Mode
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Generates Technical, Behavioral, HR, Experience-Gap, and Questions-for-Employer grounded strictly in your actual resume.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleGenerate}
        className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Select Resume
          </label>
          <select
            value={resumeId}
            onChange={(e) => setResumeId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Select Target Job Description
          </label>
          <select
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} {j.company ? `— ${j.company}` : ''}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={generating || !resumeId || !jobId}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {generating ? 'Generating...' : 'Generate Question Deck'}
        </button>
      </form>

      <div className="space-y-4">
        {questions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-navy-900">
            Select a resume and job description above to generate tailored interview questions and practice answers.
          </div>
        ) : (
          questions.map((q) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
                  <MessageSquare className="h-3 w-3" />
                  {q.category.replace('_', ' ')}
                </span>
                {q.evidenceUsed && (
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Evidence Anchor: {q.evidenceUsed}
                  </span>
                )}
              </div>

              <h3 className="mt-3 text-sm font-extrabold text-navy-900 dark:text-white">
                {q.question}
              </h3>

              <div className="mt-3 rounded-xl bg-slate-50 p-3.5 text-xs leading-relaxed whitespace-pre-line text-slate-700 dark:bg-navy-950 dark:text-slate-300">
                <strong className="block text-[11px] uppercase text-slate-400">
                  Grounded Answer Outline:
                </strong>
                {q.modelAnswerOutline}
              </div>

              {/* Practice Mode */}
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Practice Mode — Draft Your Spoken Answer:
                </label>
                <textarea
                  rows={3}
                  value={practiceDrafts[q.id] ?? q.userPracticeAnswer ?? ''}
                  onChange={(e) =>
                    setPracticeDrafts({ ...practiceDrafts, [q.id]: e.target.value })
                  }
                  placeholder="Write your STAR response citing your real roles and outcomes..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-navy-950"
                />
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleSubmitPractice(q.id)}
                    disabled={evaluatingId === q.id}
                    className="rounded-xl bg-navy-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-brand-600"
                  >
                    {evaluatingId === q.id ? 'Evaluating...' : 'Evaluate My Answer'}
                  </button>
                  {q.practiceScore !== null && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Readiness Score: {q.practiceScore}/100
                    </span>
                  )}
                </div>
                {q.aiFeedback && (
                  <p className="mt-2 rounded-lg bg-emerald-50/70 p-2.5 text-xs text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
                    <strong>Coach Feedback:</strong> {q.aiFeedback}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
