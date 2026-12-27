'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Mail, Download, Trash2, Sparkles, Save } from 'lucide-react';
import { formatDate } from '@/lib/utils';

interface CoverLetterItem {
  id: string;
  title: string;
  company: string;
  targetRole: string;
  variant: string;
  content: string;
  updatedAt: string;
}

export default function CoverLettersPage() {
  const [resumes, setResumes] = useState<Array<{ id: string; title: string }>>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; title: string; company: string | null }>>([]);
  const [letters, setLetters] = useState<CoverLetterItem[]>([]);

  const [resumeId, setResumeId] = useState('');
  const [jobId, setJobId] = useState('');
  const [company, setCompany] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [variant, setVariant] = useState<'PROFESSIONAL' | 'SHORT'>('PROFESSIONAL');

  const [activeLetter, setActiveLetter] = useState<CoverLetterItem | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [rRes, jRes, cRes] = await Promise.all([
      fetch('/api/v1/resumes'),
      fetch('/api/v1/jobs'),
      fetch('/api/v1/cover-letters'),
    ]);
    const [rJson, jJson, cJson] = await Promise.all([rRes.json(), jRes.json(), cRes.json()]);
    if (rJson.resumes) {
      setResumes(rJson.resumes);
      if (rJson.resumes[0]) setResumeId(rJson.resumes[0].id);
    }
    if (jJson.jobs) {
      setJobs(jJson.jobs);
      if (jJson.jobs[0]) {
        setJobId(jJson.jobs[0].id);
        setCompany(jJson.jobs[0].company || '');
        setTargetRole(jJson.jobs[0].title || '');
      }
    }
    if (cJson.coverLetters) {
      setLetters(cJson.coverLetters);
      if (cJson.coverLetters[0]) setActiveLetter(cJson.coverLetters[0]);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    const res = await fetch('/api/v1/cover-letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resumeId,
        jobDescriptionId: jobId || undefined,
        company,
        targetRole,
        variant,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Could not generate cover letter.');
    } else {
      setActiveLetter(json.coverLetter);
      await loadData();
    }
    setGenerating(false);
  };

  const handleSaveEdit = async () => {
    if (!activeLetter) return;
    setSaving(true);
    await fetch('/api/v1/cover-letters', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: activeLetter.id,
        title: activeLetter.title,
        content: activeLetter.content,
      }),
    });
    await loadData();
    setSaving(false);
  };

  const handleExport = async (format: 'pdf' | 'docx') => {
    if (!activeLetter) return;
    await handleSaveEdit();
    const res = await fetch('/api/v1/cover-letters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'EXPORT', id: activeLetter.id, format }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeLetter.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/v1/cover-letters?id=${id}`, { method: 'DELETE' });
    if (activeLetter?.id === id) setActiveLetter(null);
    await loadData();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          Grounded Cover Letter Generator
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Creates personalized professional or concise cover letters using only your verified resume history—never inventing company connections or achievements.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Source Resume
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

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Saved Job (Optional)
            </label>
            <select
              value={jobId}
              onChange={(e) => {
                const id = e.target.value;
                setJobId(id);
                const found = jobs.find((j) => j.id === id);
                if (found) {
                  setTargetRole(found.title);
                  setCompany(found.company || '');
                }
              }}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="">Manual Role / Company</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Target Job Title
            </label>
            <input
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Senior Product Analyst"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Company Name
            </label>
            <input
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company Name"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Format Length
            </label>
            <select
              value={variant}
              onChange={(e) => setVariant(e.target.value as 'PROFESSIONAL' | 'SHORT')}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            >
              <option value="PROFESSIONAL">Full Professional Letter</option>
              <option value="SHORT">Concise Note (Short)</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={generating || resumes.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {generating ? 'Drafting Letter...' : 'Generate Grounded Cover Letter'}
          </button>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900 lg:col-span-4">
          <h2 className="text-sm font-bold text-navy-900 dark:text-white">
            Saved Cover Letters ({letters.length})
          </h2>
          <div className="mt-3 space-y-2">
            {letters.map((l) => (
              <div
                key={l.id}
                className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                  activeLetter?.id === l.id
                    ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/30'
                    : 'border-slate-100 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveLetter(l)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate font-bold text-navy-900 dark:text-white">{l.title}</p>
                  <p className="text-[11px] text-slate-500">{formatDate(l.updatedAt)}</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(l.id)}
                  className="p-1 text-red-600 hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900 lg:col-span-8">
          {activeLetter ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-brand-600" />
                  <input
                    value={activeLetter.title}
                    onChange={(e) =>
                      setActiveLetter({ ...activeLetter, title: e.target.value })
                    }
                    className="rounded-lg border border-slate-200 bg-transparent px-2.5 py-1 text-sm font-bold dark:border-slate-700"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    disabled={saving}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white dark:bg-brand-600"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('docx')}
                    className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> DOCX
                  </button>
                </div>
              </div>

              <textarea
                rows={16}
                value={activeLetter.content}
                onChange={(e) =>
                  setActiveLetter({ ...activeLetter, content: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white p-4 text-xs leading-relaxed dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
          ) : (
            <p className="py-12 text-center text-xs text-slate-500">
              Generate or select a cover letter to edit and export as PDF or DOCX.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
