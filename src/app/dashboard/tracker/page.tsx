'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Calendar } from 'lucide-react';
import { formatDate } from '@/lib/utils';

const STATUSES = [
  'INTERESTED',
  'PREPARING',
  'APPLIED',
  'ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
];

interface ApplicationItem {
  id: string;
  company: string;
  jobTitle: string;
  status: string;
  matchScore: number | null;
  applicationDate: string | null;
  interviewDate: string | null;
  notes: string | null;
  resume?: { title: string } | null;
  resumeVersion?: { versionNumber: number; label: string } | null;
}

export default function ApplicationTrackerPage() {
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [resumes, setResumes] = useState<Array<{ id: string; title: string }>>([]);

  const [company, setCompany] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [status, setStatus] = useState('APPLIED');
  const [resumeId, setResumeId] = useState('');
  const [matchScore, setMatchScore] = useState('');
  const [applicationDate, setApplicationDate] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [aRes, rRes] = await Promise.all([
      fetch('/api/v1/applications'),
      fetch('/api/v1/resumes'),
    ]);
    const [aJson, rJson] = await Promise.all([aRes.json(), rRes.json()]);
    if (aJson.applications) setApplications(aJson.applications);
    if (aJson.statusCounts) setStatusCounts(aJson.statusCounts);
    if (rJson.resumes) setResumes(rJson.resumes);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/v1/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company,
        jobTitle,
        status,
        resumeId: resumeId || null,
        matchScore: matchScore ? Number(matchScore) : null,
        applicationDate: applicationDate || null,
        interviewDate: interviewDate || null,
        notes,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Could not save job application.');
    } else {
      setCompany('');
      setJobTitle('');
      setMatchScore('');
      setNotes('');
      await loadAll();
    }
  };

  const handleStatusChange = async (id: string, nextStatus: string) => {
    await fetch('/api/v1/applications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    await loadAll();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/v1/applications?id=${id}`, { method: 'DELETE' });
    await loadAll();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          Job Application Tracker &amp; Pipeline Analytics
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Track every application across all 8 hiring stages alongside the resume version and ATS match score used.
        </p>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {STATUSES.map((st) => (
          <div
            key={st}
            className="rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-800 dark:bg-navy-900"
          >
            <p className="text-[10px] font-bold uppercase text-slate-500">{st}</p>
            <p className="mt-1 text-xl font-extrabold text-navy-900 dark:text-white">
              {statusCounts[st] || 0}
            </p>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Add Application Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900"
      >
        <h2 className="text-sm font-bold text-navy-900 dark:text-white">
          Log Target Application
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            required
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Company Name *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
          <input
            required
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            placeholder="Job Title *"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            value={resumeId}
            onChange={(e) => setResumeId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            <option value="">Resume Version Used (Optional)</option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={100}
            value={matchScore}
            onChange={(e) => setMatchScore(e.target.value)}
            placeholder="Match Score (0–100)"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
          <input
            type="date"
            value={applicationDate}
            onChange={(e) => setApplicationDate(e.target.value)}
            title="Application Date"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
          <input
            type="date"
            value={interviewDate}
            onChange={(e) => setInterviewDate(e.target.value)}
            title="Interview Date"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Recruiter / Stage Notes"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
        </div>
        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Save Application
          </button>
        </div>
      </form>

      {/* Applications Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
        <h2 className="text-base font-bold text-navy-900 dark:text-white">
          Tracked Applications ({applications.length})
        </h2>
        {applications.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No tracked applications yet. Add your first target position above.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {applications.map((app) => (
              <div
                key={app.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-navy-900 dark:text-white">
                      {app.jobTitle} — {app.company}
                    </span>
                    {app.matchScore !== null && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        Match: {Math.round(app.matchScore)}/100
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-3 text-slate-500">
                    {app.resume && <span>Resume: {app.resume.title}</span>}
                    {app.applicationDate && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> Applied {formatDate(app.applicationDate)}
                      </span>
                    )}
                    {app.interviewDate && (
                      <span className="font-semibold text-brand-600">
                        Interview: {formatDate(app.interviewDate)}
                      </span>
                    )}
                  </p>
                  {app.notes && <p className="mt-1 text-slate-600 dark:text-slate-300">{app.notes}</p>}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={app.status}
                    onChange={(e) => handleStatusChange(app.id, e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-navy-950"
                  >
                    {STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(app.id)}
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
