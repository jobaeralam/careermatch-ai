'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Trash2, ShieldCheck, Save } from 'lucide-react';

export default function AccountSettingsPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [headline, setHeadline] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [retentionDays, setRetentionDays] = useState(365);
  const [aiConsent, setAiConsent] = useState(true);
  const [verifiedReview, setVerifiedReview] = useState('');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then((r) => r.json())
      .then((json) => {
        if (json.user) {
          setName(json.user.name || '');
          setEmail(json.user.email || '');
          setRetentionDays(json.user.retentionDays || 365);
          setAiConsent(Boolean(json.user.aiConsentAcceptedAt));
        }
        if (json.profile) {
          setHeadline(json.profile.headline || '');
          setPhone(json.profile.phone || '');
          setLocation(json.profile.location || '');
          setLinkedinUrl(json.profile.linkedinUrl || '');
          setPortfolioUrl(json.profile.portfolioUrl || '');
          setTargetRole(json.profile.targetRole || '');
        }
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const res = await fetch('/api/v1/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        headline,
        phone,
        location,
        linkedinUrl,
        portfolioUrl,
        targetRole,
        retentionDays,
        aiConsent,
        ...(verifiedReview.trim().length >= 15
          ? { verifiedReview: verifiedReview.trim() }
          : {}),
      }),
    });
    if (res.ok) {
      setNotice('Account profile, privacy & retention settings updated.');
      setVerifiedReview('');
      router.refresh();
    }
    setSaving(false);
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.prompt(
      'Type DELETE to permanently erase your account, resumes, analyses, and private document vault:'
    );
    if (confirmed !== 'DELETE') return;

    const res = await fetch('/api/v1/auth/me', { method: 'DELETE' });
    if (res.ok) {
      router.push('/');
      router.refresh();
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          User Profile, AI Consent &amp; Data Privacy
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Manage your personal career profile, external AI consent, private file retention period, full data export, and account deletion.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-navy-900"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Full Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Account Email
            </label>
            <input
              disabled
              value={email}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-navy-800"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Target Job Role
            </label>
            <input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Full-Stack Engineer"
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Professional Headline
            </label>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Phone
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Location
            </label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              LinkedIn URL
            </label>
            <input
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Document Retention Window (Days)
            </label>
            <input
              type="number"
              min={7}
              max={1825}
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value || 365))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
            />
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-navy-950">
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(e) => setAiConsent(e.target.checked)}
            className="mt-0.5 rounded"
          />
          <div>
            <p className="font-bold text-navy-900 dark:text-white">
              External AI Provider Consent &amp; Zero-Training Guarantee
            </p>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400">
              When enabled (and an API key is configured), CareerMatch AI sends sanitized document data over encrypted HTTPS for semantic analysis. Turn this off at any time to run 100% local deterministic extraction and scoring only.
            </p>
          </div>
        </label>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
            Optional: Submit a Genuine Verified Candidate Review (displayed on Landing Page after running at least 1 real ATS analysis)
          </label>
          <textarea
            rows={2}
            value={verifiedReview}
            onChange={(e) => setVerifiedReview(e.target.value)}
            placeholder="Share your honest experience with CareerMatch AI (15–360 characters)..."
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-xs dark:border-slate-700 dark:bg-navy-950"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white shadow-xs"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Data Portability & Account Deletion */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
          <div className="flex items-center gap-2 font-bold text-navy-900 dark:text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="text-sm">Export All Personal Career Data</h2>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Download a complete machine-readable JSON archive of your profile, resumes, versions, job descriptions, ATS reports, cover letters, and tracker history.
          </p>
          <a
            href="/api/v1/account/export"
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
          >
            <Download className="h-4 w-4" /> Download JSON Data Export
          </a>
        </div>

        <div className="rounded-2xl border border-red-200 bg-white p-6 dark:border-red-900/60 dark:bg-navy-900">
          <h2 className="text-sm font-bold text-red-700 dark:text-red-400">
            Permanent Account &amp; Private Vault Deletion
          </h2>
          <p className="mt-2 text-xs text-slate-500">
            Immediately deletes your user account, database records, and all uploaded PDF/DOCX files stored in your private vault. This action cannot be undone.
          </p>
          <button
            type="button"
            onClick={handleDeleteAccount}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            <Trash2 className="h-4 w-4" /> Permanently Delete Account
          </button>
        </div>
      </div>
    </div>
  );
}
