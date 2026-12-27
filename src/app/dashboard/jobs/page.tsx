'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Upload,
  ClipboardPaste,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Plus,
} from 'lucide-react';
import type { ParsedJobDescriptionData } from '@/types/domain';
import { formatDate } from '@/lib/utils';

interface RequirementItem {
  id?: string;
  category: string;
  requirementType: string;
  text: string;
  importanceWeight: number;
  frequency: number;
}

interface JobItem {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  employmentType: string | null;
  rawText: string;
  parsedData: ParsedJobDescriptionData;
  requirements: RequirementItem[];
  createdAt: string;
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [mode, setMode] = useState<'paste' | 'upload'>('paste');
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [rawText, setRawText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedJob, setSelectedJob] = useState<JobItem | null>(null);
  const [savingEdits, setSavingEdits] = useState(false);

  const loadJobs = useCallback(async () => {
    const res = await fetch('/api/v1/jobs');
    const json = await res.json();
    if (res.ok && json.jobs) {
      setJobs(json.jobs);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      let res: Response;
      if (mode === 'upload' && file) {
        const formData = new FormData();
        formData.append('file', file);
        if (title) formData.append('title', title);
        if (company) formData.append('company', company);
        res = await fetch('/api/v1/jobs', { method: 'POST', body: formData });
      } else {
        res = await fetch('/api/v1/jobs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, company, rawText }),
        });
      }

      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to parse job description.');
      } else {
        setNotice(
          `Extracted ${json.job.requirements.length} classified requirements from "${json.job.title}". Review or adjust weights below before running ATS analysis.`
        );
        setTitle('');
        setCompany('');
        setRawText('');
        setFile(null);
        await loadJobs();
        setSelectedJob(json.job);
      }
    } catch {
      setError('Network error while saving job description.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveJobEdits = async () => {
    if (!selectedJob) return;
    setSavingEdits(true);
    const res = await fetch(`/api/v1/jobs/${selectedJob.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: selectedJob.title,
        company: selectedJob.company,
        location: selectedJob.location,
        employmentType: selectedJob.employmentType,
        parsedData: selectedJob.parsedData,
        requirements: selectedJob.requirements,
      }),
    });
    if (res.ok) {
      setNotice('Updated extracted job requirements and importance weights.');
      await loadJobs();
    }
    setSavingEdits(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this saved job description?')) return;
    const res = await fetch(`/api/v1/jobs/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (selectedJob?.id === id) setSelectedJob(null);
      await loadJobs();
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          Job Description Input &amp; Requirement Classifier
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Paste complete job requirements or upload a PDF/DOCX/TXT posting. CareerMatch AI classifies requirements into categories A–I with importance weights without assuming unlisted criteria.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Option A / Option B Input Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-navy-950">
            <button
              type="button"
              onClick={() => setMode('paste')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                mode === 'paste'
                  ? 'bg-navy-800 text-white dark:bg-brand-600'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Option A: Paste Job Description
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                mode === 'upload'
                  ? 'bg-navy-800 text-white dark:bg-brand-600'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Option B: Upload PDF / DOCX / TXT
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Target Job Title (optional — auto-detected if blank)
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Senior Full-Stack Software Engineer"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Company Name (optional)
            </label>
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g., Stripe / Acme Analytics"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        </div>

        {mode === 'paste' ? (
          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Complete Job Requirements &amp; Responsibilities
            </label>
            <textarea
              rows={8}
              required
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste the full job description including responsibilities, required technical skills, years of experience, education, certifications, and preferred qualifications..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3.5 text-xs leading-relaxed dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        ) : (
          <div className="mt-4 rounded-xl border-2 border-dashed border-slate-300 p-6 text-center dark:border-slate-700">
            <input
              type="file"
              accept=".pdf,.docx,.txt"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="text-xs"
            />
            <p className="mt-2 text-[11px] text-slate-500">
              Supported formats: PDF, DOCX, TXT (Max 10 MB)
            </p>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? 'Extracting & Classifying...' : 'Extract & Classify Requirements'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>

      {/* Extracted Requirement Editor */}
      {selectedJob && (
        <div className="rounded-2xl border-2 border-brand-500/40 bg-white p-6 shadow-md dark:bg-navy-900">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-bold uppercase text-brand-600 dark:text-brand-400">
                Classified Job Requirements (Categories A–I)
              </span>
              <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">
                {selectedJob.title} {selectedJob.company ? `— ${selectedJob.company}` : ''}
              </h2>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSaveJobEdits}
                disabled={savingEdits}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {savingEdits ? 'Saving...' : 'Save Requirement Edits'}
              </button>
              <Link
                href={`/dashboard/analyze?jobId=${selectedJob.id}`}
                className="rounded-xl bg-navy-800 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-brand-600"
              >
                Run ATS Analysis →
              </Link>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <input
              value={selectedJob.title}
              onChange={(e) => setSelectedJob({ ...selectedJob, title: e.target.value })}
              placeholder="Job Title"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
            />
            <input
              value={selectedJob.company || ''}
              onChange={(e) => setSelectedJob({ ...selectedJob, company: e.target.value })}
              placeholder="Company Name"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
            <input
              value={selectedJob.location || ''}
              onChange={(e) => setSelectedJob({ ...selectedJob, location: e.target.value })}
              placeholder="Location / Remote"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>

          <div className="mt-5 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Weighted Requirements ({selectedJob.requirements.length})
            </h3>
            <button
              type="button"
              onClick={() =>
                setSelectedJob({
                  ...selectedJob,
                  requirements: [
                    ...selectedJob.requirements,
                    {
                      category: 'TECHNICAL',
                      requirementType: 'EXPLICIT_REQUIRED',
                      text: 'New requirement',
                      importanceWeight: 7,
                      frequency: 1,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
            >
              <Plus className="h-3.5 w-3.5" /> Add Requirement
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {selectedJob.requirements.map((reqItem, idx) => (
              <div
                key={idx}
                className="grid items-center gap-2 rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800 sm:grid-cols-12"
              >
                <input
                  value={reqItem.text}
                  onChange={(e) => {
                    const next = [...selectedJob.requirements];
                    next[idx] = { ...reqItem, text: e.target.value };
                    setSelectedJob({ ...selectedJob, requirements: next });
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 sm:col-span-5 dark:border-slate-700 dark:bg-navy-950"
                />
                <select
                  value={reqItem.category}
                  onChange={(e) => {
                    const next = [...selectedJob.requirements];
                    next[idx] = { ...reqItem, category: e.target.value };
                    setSelectedJob({ ...selectedJob, requirements: next });
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 sm:col-span-3 dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="MANDATORY">A. Mandatory</option>
                  <option value="PREFERRED">B. Preferred</option>
                  <option value="TECHNICAL">C. Technical</option>
                  <option value="EXPERIENCE">D. Experience</option>
                  <option value="EDUCATION">E. Education</option>
                  <option value="CERTIFICATION">F. Certification</option>
                  <option value="SOFT_SKILL">G. Soft Skill</option>
                  <option value="INDUSTRY">H. Industry</option>
                  <option value="TOOL">I. Tool / Tech</option>
                </select>
                <select
                  value={reqItem.requirementType}
                  onChange={(e) => {
                    const next = [...selectedJob.requirements];
                    next[idx] = { ...reqItem, requirementType: e.target.value };
                    setSelectedJob({ ...selectedJob, requirements: next });
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 sm:col-span-2 dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="EXPLICIT_REQUIRED">Required</option>
                  <option value="REPEATED_EMPHASIZED">Emphasized</option>
                  <option value="PREFERRED">Preferred</option>
                  <option value="OPTIONAL">Optional</option>
                  <option value="AMBIGUOUS">Ambiguous</option>
                </select>
                <div className="flex items-center justify-between gap-2 sm:col-span-2">
                  <input
                    type="number"
                    min={1}
                    max={10}
                    step={0.5}
                    value={reqItem.importanceWeight}
                    onChange={(e) => {
                      const next = [...selectedJob.requirements];
                      next[idx] = {
                        ...reqItem,
                        importanceWeight: Number(e.target.value || 5),
                      };
                      setSelectedJob({ ...selectedJob, requirements: next });
                    }}
                    title="Importance Weight (1-10)"
                    className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center dark:border-slate-700 dark:bg-navy-950"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = selectedJob.requirements.filter((_, i) => i !== idx);
                      setSelectedJob({ ...selectedJob, requirements: next });
                    }}
                    className="text-red-600 hover:underline"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Job Library */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
        <h2 className="text-base font-bold text-navy-900 dark:text-white">
          Saved Job Descriptions ({jobs.length})
        </h2>
        {jobs.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No job descriptions saved yet. Paste or upload a posting above.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {jobs.map((j) => (
              <div
                key={j.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-emerald-600" />
                    <span className="text-sm font-bold text-navy-900 dark:text-white">
                      {j.title}
                    </span>
                    {j.company && (
                      <span className="text-xs font-medium text-slate-500">— {j.company}</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {j.requirements.length} classified requirements • Added {formatDate(j.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedJob(j)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
                  >
                    Edit Requirements
                  </button>
                  <Link
                    href={`/dashboard/analyze?jobId=${j.id}`}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    Analyze Match →
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(j.id)}
                    className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-slate-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
