'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PenTool, Plus, Layers, ArrowRight } from 'lucide-react';
import { RESUME_TEMPLATES } from '@/lib/plans';
import { formatDate } from '@/lib/utils';

export default function ResumeBuilderHubPage() {
  const router = useRouter();
  const [resumes, setResumes] = useState<
    Array<{
      id: string;
      title: string;
      isOriginal: boolean;
      updatedAt: string;
      versions: Array<{
        id: string;
        versionNumber: number;
        label: string;
        templateSlug: string;
        updatedAt: string;
      }>;
    }>
  >([]);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/resumes')
      .then((r) => r.json())
      .then((json) => {
        if (json.resumes) setResumes(json.resumes);
      });
  }, []);

  const handleCreateBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    const res = await fetch('/api/v1/resumes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newTitle.trim() || 'Targeted Professional Resume',
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Could not create new resume.');
      setCreating(false);
      return;
    }
    router.push(`/dashboard/editor/${json.resume.latestVersionId}`);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          Professional Resume Builder &amp; Live Editor
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Open any saved or job-optimized resume version in the split-pane live editor, switch across 6 ATS-clean templates, and export verified PDF or DOCX documents.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreateBlank}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900 sm:flex-row sm:items-center"
      >
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Enter a title to build a fresh resume from scratch (e.g., Full-Stack Developer Resume)..."
          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-navy-950"
        />
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          {creating ? 'Creating...' : 'Create in Live Editor'}
        </button>
      </form>

      {/* Existing Resume Versions */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
        <h2 className="text-base font-bold text-navy-900 dark:text-white">
          Editable Resume Versions
        </h2>
        {resumes.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">
            No resumes yet. Create one above or upload an existing PDF/DOCX in My Resumes.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {resumes.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-navy-900 dark:text-white">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {r.versions.length} version(s) • Updated {formatDate(r.updatedAt)}
                    </p>
                  </div>
                  {r.versions[0] && (
                    <Link
                      href={`/dashboard/editor/${r.versions[0].id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      <PenTool className="h-3.5 w-3.5" />
                      Edit Latest Version (v{r.versions[0].versionNumber})
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Template Gallery Reference */}
      <div>
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          6 Built-In ATS-Clean Templates
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {RESUME_TEMPLATES.map((t) => (
            <div
              key={t.slug}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase text-emerald-600">
                  <Layers className="h-3.5 w-3.5" /> Included Free
                </span>
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: t.accentDefault }}
                />
              </div>
              <h3 className="mt-2 text-sm font-bold text-navy-900 dark:text-white">{t.name}</h3>
              <p className="mt-1 text-xs text-slate-500">{t.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
