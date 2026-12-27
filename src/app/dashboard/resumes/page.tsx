'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Upload,
  FileText,
  CheckCircle2,
  Trash2,
  Copy,
  Edit3,
  Download,
  Plus,
  GitCompare,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import type { ParsedResumeData } from '@/types/domain';
import { formatDate } from '@/lib/utils';

interface ResumeListItem {
  id: string;
  title: string;
  isOriginal: boolean;
  parseConfidence: number;
  createdAt: string;
  updatedAt: string;
  documentFile?: {
    id: string;
    originalName: string;
    sizeBytes: number;
    ocrUsed: boolean;
  } | null;
  versions: Array<{
    id: string;
    versionNumber: number;
    label: string;
    templateSlug: string;
    updatedAt: string;
  }>;
  verifiedData: ParsedResumeData;
}

export default function ResumesPage() {
  const [resumes, setResumes] = useState<ResumeListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editData, setEditData] = useState<ParsedResumeData | null>(null);
  const [savingCorrection, setSavingCorrection] = useState(false);

  const [compareIds, setCompareIds] = useState<[string, string] | null>(null);

  const loadResumes = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/v1/resumes');
    const json = await res.json();
    if (res.ok && json.resumes) {
      setResumes(json.resumes);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  const handleFileUpload = async (file: File) => {
    setError(null);
    setNotice(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/v1/resumes', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Resume upload failed.');
      } else {
        const warnText =
          json.resume.warnings?.length > 0 ? ` (${json.resume.warnings.join(' ')})` : '';
        setNotice(
          `Uploaded & extracted "${json.resume.title}"${
            json.resume.ocrUsed ? ' via OCR' : ''
          }.${warnText} Review extracted fields below.`
        );
        await loadResumes();
        openInspector(json.resume.id, json.resume.title, json.resume.verifiedData);
      }
    } catch {
      setError('Upload failed due to a network error.');
    } finally {
      setUploading(false);
    }
  };

  const openInspector = (id: string, title: string, data: ParsedResumeData) => {
    setSelectedId(id);
    setEditTitle(title);
    setEditData(JSON.parse(JSON.stringify(data)));
  };

  const saveVerifiedCorrections = async () => {
    if (!selectedId || !editData) return;
    setSavingCorrection(true);
    setError(null);
    const res = await fetch(`/api/v1/resumes/${selectedId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: editTitle,
        verifiedData: editData,
        versionLabel: 'Candidate Verified Correction',
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Failed to save corrections.');
    } else {
      setNotice(
        'Saved verified candidate facts as a new version while keeping your original uploaded file intact.'
      );
      await loadResumes();
    }
    setSavingCorrection(false);
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/v1/resumes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DUPLICATE' }),
    });
    if (res.ok) {
      setNotice('Duplicated resume into a separate editable document.');
      await loadResumes();
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Permanently delete this resume and its stored file?')) return;
    const res = await fetch(`/api/v1/resumes/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (selectedId === id) {
        setSelectedId(null);
        setEditData(null);
      }
      await loadResumes();
    }
  };

  const compareLeft = compareIds ? resumes.find((r) => r.id === compareIds[0]) : null;
  const compareRight = compareIds ? resumes.find((r) => r.id === compareIds[1]) : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
            Resume Vault &amp; Structured Parser
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Upload PDF, DOCX, DOC, TXT, or scanned resumes (up to 10 MB). Your original resume is preserved as an immutable source of truth.
          </p>
        </div>
        {resumes.length >= 2 && (
          <button
            type="button"
            onClick={() =>
              setCompareIds(compareIds ? null : [resumes[0].id, resumes[1].id])
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-900 dark:text-white"
          >
            <GitCompare className="h-4 w-4 text-brand-600" />
            {compareIds ? 'Close Comparison' : 'Compare Resumes'}
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFileUpload(f);
        }}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragActive
            ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/40'
            : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-navy-900'
        }`}
      >
        <Upload className="mx-auto h-9 w-9 text-brand-600 dark:text-brand-400" />
        <h2 className="mt-3 text-base font-bold text-navy-900 dark:text-white">
          {uploading
            ? 'Validating, extracting sections & running structured parser...'
            : 'Drag and drop your resume here, or browse files'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Supports PDF, DOCX, DOC, TXT, and scanned PNG/JPG (built-in OCR) • Max 10 MB
        </p>

        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95">
          <Plus className="h-4 w-4" />
          <span>{uploading ? 'Processing...' : 'Select Resume File'}</span>
          <input
            type="file"
            accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg"
            disabled={uploading}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {/* Side-by-Side Resume Comparison View */}
      {compareIds && (
        <div className="rounded-2xl border border-brand-200 bg-white p-6 dark:border-brand-900 dark:bg-navy-900">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">
            Compare Two Saved Resumes
          </h3>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {[0, 1].map((slot) => {
              const item = slot === 0 ? compareLeft : compareRight;
              return (
                <div
                  key={slot}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <select
                    value={compareIds[slot]}
                    onChange={(e) => {
                      const next: [string, string] = [...compareIds] as [string, string];
                      next[slot] = e.target.value;
                      setCompareIds(next);
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-navy-950"
                  >
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} ({r.isOriginal ? 'Original' : 'Optimized/Copy'})
                      </option>
                    ))}
                  </select>
                  {item && (
                    <div className="mt-3 space-y-2 text-xs">
                      <p>
                        <strong>Candidate:</strong> {item.verifiedData?.personalInfo?.fullName || '—'}
                      </p>
                      <p>
                        <strong>Summary:</strong>{' '}
                        {item.verifiedData?.professionalSummary || 'No summary'}
                      </p>
                      <p>
                        <strong>Technical Skills ({item.verifiedData?.technicalSkills?.length || 0}):</strong>{' '}
                        {(item.verifiedData?.technicalSkills || []).join(', ') || 'None'}
                      </p>
                      <p>
                        <strong>Experience Roles:</strong>{' '}
                        {item.verifiedData?.workExperience?.length || 0} •{' '}
                        <strong>Versions:</strong> {item.versions.length}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Saved Resumes List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
        <h2 className="text-base font-bold text-navy-900 dark:text-white">
          Your Stored Resumes ({resumes.length})
        </h2>

        {loading ? (
          <p className="mt-4 text-xs text-slate-500">Loading resumes...</p>
        ) : resumes.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No resumes uploaded yet. Drop a file above to extract structured candidate information.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {resumes.map((r) => (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <FileText className="h-4 w-4 text-brand-600" />
                    <span className="text-sm font-bold text-navy-900 dark:text-white">
                      {r.title}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        r.isOriginal
                          ? 'bg-navy-50 text-navy-800 dark:bg-navy-800 dark:text-slate-200'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {r.isOriginal ? 'Source Resume' : 'Derived / Optimized'}
                    </span>
                    {r.documentFile?.ocrUsed && (
                      <span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-semibold text-orange-700">
                        OCR Extracted
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {r.versions.length} version(s) • Updated {formatDate(r.updatedAt)} •{' '}
                    {(r.verifiedData?.technicalSkills || []).length} technical skills extracted
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openInspector(r.id, r.title, r.verifiedData)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-navy-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Review &amp; Correct Parsing
                  </button>

                  {r.versions[0] && (
                    <Link
                      href={`/dashboard/editor/${r.versions[0].id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Live Editor
                    </Link>
                  )}

                  {r.documentFile && (
                    <a
                      href={`/api/v1/resumes/${r.id}/file`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      title="Download private original file"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDuplicate(r.id)}
                    title="Duplicate Resume"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    title="Delete Resume"
                    className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Structured Parsing Review & Correction Editor */}
      {selectedId && editData && (
        <div className="rounded-2xl border-2 border-brand-500/40 bg-white p-6 shadow-md dark:bg-navy-900">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                Extracted Candidate Facts Inspector
              </span>
              <h3 className="text-lg font-extrabold text-navy-900 dark:text-white">
                Review &amp; Correct Extracted Information
              </h3>
              <p className="text-xs text-slate-500">
                Edits here update your verified factual profile for ATS matching without overwriting your original uploaded document.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={saveVerifiedCorrections}
                disabled={savingCorrection}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingCorrection ? 'Saving...' : 'Save Verified Facts'}
              </button>
              <Link
                href={`/dashboard/analyze?resumeId=${selectedId}`}
                className="rounded-xl bg-navy-800 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-brand-600"
              >
                Analyze Against Job →
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Document Title (Rename)
              </label>
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Full Name
              </label>
              <input
                value={editData.personalInfo.fullName}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    personalInfo: { ...editData.personalInfo, fullName: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Email
              </label>
              <input
                value={editData.personalInfo.email}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    personalInfo: { ...editData.personalInfo, email: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Phone
              </label>
              <input
                value={editData.personalInfo.phone}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    personalInfo: { ...editData.personalInfo, phone: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Location
              </label>
              <input
                value={editData.personalInfo.location}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    personalInfo: { ...editData.personalInfo, location: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                LinkedIn URL
              </label>
              <input
                value={editData.personalInfo.linkedin}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    personalInfo: { ...editData.personalInfo, linkedin: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Portfolio / GitHub
              </label>
              <input
                value={editData.personalInfo.portfolio}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    personalInfo: { ...editData.personalInfo, portfolio: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Total Years Experience
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step={0.5}
                value={editData.estimatedTotalYearsExperience}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    estimatedTotalYearsExperience: Number(e.target.value || 0),
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Professional Summary
              </label>
              <textarea
                rows={3}
                value={editData.professionalSummary}
                onChange={(e) =>
                  setEditData({ ...editData, professionalSummary: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Technical Skills (comma-separated)
              </label>
              <textarea
                rows={3}
                value={editData.technicalSkills.join(', ')}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    technicalSkills: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Soft Skills &amp; Competencies (comma-separated)
              </label>
              <input
                value={editData.softSkills.join(', ')}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    softSkills: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Languages (comma-separated)
              </label>
              <input
                value={editData.languages.join(', ')}
                onChange={(e) =>
                  setEditData({
                    ...editData,
                    languages: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>
          </div>

          {/* Work Experience Items */}
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Extracted Work Experience ({editData.workExperience.length})
              </h4>
              <button
                type="button"
                onClick={() =>
                  setEditData({
                    ...editData,
                    workExperience: [
                      ...editData.workExperience,
                      {
                        id: crypto.randomUUID(),
                        jobTitle: 'Role Title',
                        company: 'Company Name',
                        location: '',
                        startDate: '2023',
                        endDate: 'Present',
                        isCurrent: true,
                        responsibilities: ['Describe your factual responsibility'],
                        achievements: [],
                      },
                    ],
                  })
                }
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                + Add Role
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {editData.workExperience.map((exp, idx) => (
                <div
                  key={exp.id || idx}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="grid gap-3 sm:grid-cols-4">
                    <input
                      value={exp.jobTitle}
                      onChange={(e) => {
                        const next = [...editData.workExperience];
                        next[idx] = { ...exp, jobTitle: e.target.value };
                        setEditData({ ...editData, workExperience: next });
                      }}
                      placeholder="Job Title"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
                    />
                    <input
                      value={exp.company}
                      onChange={(e) => {
                        const next = [...editData.workExperience];
                        next[idx] = { ...exp, company: e.target.value };
                        setEditData({ ...editData, workExperience: next });
                      }}
                      placeholder="Company"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                    <input
                      value={exp.startDate}
                      onChange={(e) => {
                        const next = [...editData.workExperience];
                        next[idx] = { ...exp, startDate: e.target.value };
                        setEditData({ ...editData, workExperience: next });
                      }}
                      placeholder="Start Date"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                    <div className="flex gap-2">
                      <input
                        value={exp.endDate}
                        onChange={(e) => {
                          const next = [...editData.workExperience];
                          next[idx] = { ...exp, endDate: e.target.value };
                          setEditData({ ...editData, workExperience: next });
                        }}
                        placeholder="End Date"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = editData.workExperience.filter((_, i) => i !== idx);
                          setEditData({ ...editData, workExperience: next });
                        }}
                        className="text-xs text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={[...exp.responsibilities, ...exp.achievements].join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const next = [...editData.workExperience];
                      next[idx] = { ...exp, responsibilities: lines, achievements: [] };
                      setEditData({ ...editData, workExperience: next });
                    }}
                    placeholder="One responsibility or achievement per line"
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Education & Certifications */}
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Education ({editData.education.length})
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setEditData({
                      ...editData,
                      education: [
                        ...editData.education,
                        {
                          id: crypto.randomUUID(),
                          degree: 'B.Sc. in Computer Science',
                          fieldOfStudy: '',
                          institution: 'University Name',
                          graduationDate: '2022',
                          gpaOrHonors: '',
                        },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  + Add Education
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {editData.education.map((edu, idx) => (
                  <div
                    key={edu.id || idx}
                    className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"
                  >
                    <input
                      value={edu.degree}
                      onChange={(e) => {
                        const next = [...editData.education];
                        next[idx] = { ...edu, degree: e.target.value };
                        setEditData({ ...editData, education: next });
                      }}
                      placeholder="Degree"
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                    <input
                      value={edu.institution}
                      onChange={(e) => {
                        const next = [...editData.education];
                        next[idx] = { ...edu, institution: e.target.value };
                        setEditData({ ...editData, education: next });
                      }}
                      placeholder="Institution"
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                    <input
                      value={edu.graduationDate}
                      onChange={(e) => {
                        const next = [...editData.education];
                        next[idx] = { ...edu, graduationDate: e.target.value };
                        setEditData({ ...editData, education: next });
                      }}
                      placeholder="Year"
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Certifications ({editData.certifications.length})
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setEditData({
                      ...editData,
                      certifications: [
                        ...editData.certifications,
                        {
                          id: crypto.randomUUID(),
                          name: 'Certification Name',
                          issuer: 'Issuer',
                          date: '',
                          credentialId: '',
                        },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  + Add Certification
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {editData.certifications.map((cert, idx) => (
                  <div
                    key={cert.id || idx}
                    className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 p-2.5 dark:border-slate-800"
                  >
                    <input
                      value={cert.name}
                      onChange={(e) => {
                        const next = [...editData.certifications];
                        next[idx] = { ...cert, name: e.target.value };
                        setEditData({ ...editData, certifications: next });
                      }}
                      placeholder="Certification"
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                    <input
                      value={cert.issuer}
                      onChange={(e) => {
                        const next = [...editData.certifications];
                        next[idx] = { ...cert, issuer: e.target.value };
                        setEditData({ ...editData, certifications: next });
                      }}
                      placeholder="Issuer"
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
