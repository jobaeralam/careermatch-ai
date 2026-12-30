'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  Users,
  Cpu,
  HardDrive,
  DollarSign,
  Layers,
  ArrowLeft,
  Save,
  Trash2,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { BrandLogo } from '@/components/ui/BrandLogo';

interface AdminPayload {
  currentAdminId?: string;
  kpis: {
    totalUsers: number;
    totalResumesCount: number;
    totalAnalysesCount: number;
    totalFilesStored: number;
    totalStorageBytes: number;
    totalAiCalls: number;
    totalTokens: number;
    totalEstimatedAiCostUsd: number;
    avgAiLatencyMs: number;
  };
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    isSuspended: boolean;
    createdAt: string;
    subscription: {
      planCode: string;
      tier: string;
      provider: string;
      currency: string;
      amountPaid: number;
    } | null;
    _count: { resumes: number; analyses: number };
  }>;
  templates: Array<{
    id: string;
    slug: string;
    name: string;
    minTier: string;
    isActive: boolean;
  }>;
  settings: Array<{ key: string; valueJson: string; description: string | null }>;
  recentAiRequests: Array<{
    id: string;
    serviceName: string;
    provider: string;
    model: string;
    promptTokens: number;
    completionTokens: number;
    estimatedCostUsd: number;
    latencyMs: number;
    status: string;
    errorMessage: string | null;
    createdAt: string;
  }>;
  errorAiRequests: Array<{
    id: string;
    serviceName: string;
    errorMessage: string | null;
    createdAt: string;
  }>;
  payments: Array<{
    id: string;
    planCode: string;
    provider: string;
    currency: string;
    amountPaid: number;
    updatedAt: string;
    user: { email: string };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    targetType: string;
    targetId: string | null;
    createdAt: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiModelInput, setAiModelInput] = useState('gpt-4o-mini');
  const [aiPromptNote, setAiPromptNote] = useState(
    'Strict anti-fabrication prompt v1.0: Never invent skills, metrics, dates, or credentials.'
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  const loadAdmin = useCallback(async () => {
    const res = await fetch('/api/v1/admin');
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Admin authorization required.');
      return;
    }
    setData(json);
    const aiSetting = json.settings?.find((s: { key: string }) => s.key === 'ai_config');
    if (aiSetting) {
      try {
        const parsed = JSON.parse(aiSetting.valueJson);
        if (parsed.model) setAiModelInput(parsed.model);
        if (parsed.systemPromptPolicy) setAiPromptNote(parsed.systemPromptPolicy);
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleUpdateUser = async (
    userId: string,
    patch: { role?: string; isSuspended?: boolean; planCode?: string }
  ) => {
    setActionError(null);
    await fetch('/api/v1/admin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_USER', userId, ...patch }),
    });
    setNotice('Updated user account & subscription policy (logged to AuditLog).');
    await loadAdmin();
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    const confirmed = window.confirm(
      `Permanently delete user "${email}" and all of their resumes, analyses, and stored documents? This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingUserId(userId);
    setActionError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/v1/admin?userId=${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(json.error || 'Could not delete user.');
      } else {
        setNotice(json.message || `Permanently deleted user ${email} (logged to AuditLog).`);
        await loadAdmin();
      }
    } catch {
      setActionError('Network error while deleting user.');
    } finally {
      setDeletingUserId(null);
    }
  };

  const handleToggleTemplate = async (templateId: string, isActive: boolean, minTier: string) => {
    await fetch('/api/v1/admin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'UPDATE_TEMPLATE', templateId, isActive, minTier }),
    });
    await loadAdmin();
  };

  const handleSaveAiAndPlanConfig = async () => {
    await fetch('/api/v1/admin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'UPDATE_SETTING',
        key: 'ai_config',
        description: 'Admin Model & Prompt Governance',
        value: {
          model: aiModelInput,
          systemPromptPolicy: aiPromptNote,
          updatedAt: new Date().toISOString(),
        },
      }),
    });
    setNotice('Saved Model, Prompt & Plan Governance settings.');
    await loadAdmin();
  };

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-8 text-center dark:bg-navy-950">
        <ShieldAlert className="h-10 w-10 text-red-600" />
        <h1 className="mt-3 text-lg font-extrabold text-navy-900 dark:text-white">{error}</h1>
        <Link
          href="/dashboard"
          className="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Return to Candidate Dashboard
        </Link>
      </div>
    );
  }

  if (!data) {
    return <div className="p-10 text-xs text-slate-500">Loading Admin Console...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 dark:bg-navy-950 sm:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <BrandLogo size="md" />
            <h1 className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">
              Admin Operations Console
            </h1>
            <p className="text-xs text-slate-500">
              Personal candidate resume contents are strictly excluded from administrative endpoints. All actions are recorded in AuditLog.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-navy-900"
          >
            <ArrowLeft className="h-4 w-4" /> Candidate Workspace
          </Link>
        </div>

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            {notice}
          </div>
        )}

        {actionError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {actionError}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Registered Users</span>
              <Users className="h-4 w-4 text-brand-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">
              {data.kpis.totalUsers}
            </p>
            <p className="text-[11px] text-slate-500">
              {data.kpis.totalResumesCount} resumes • {data.kpis.totalAnalysesCount} analyses
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>AI Requests &amp; Latency</span>
              <Cpu className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">
              {data.kpis.totalAiCalls}
            </p>
            <p className="text-[11px] text-slate-500">
              Avg latency: {data.kpis.avgAiLatencyMs} ms • {data.kpis.totalTokens} tokens
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Estimated API Cost</span>
              <DollarSign className="h-4 w-4 text-orange-500" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">
              ${data.kpis.totalEstimatedAiCostUsd.toFixed(4)}
            </p>
            <p className="text-[11px] text-slate-500">Token-metered LLM expenditure</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Private Vault Storage</span>
              <HardDrive className="h-4 w-4 text-brand-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-navy-900 dark:text-white">
              {(data.kpis.totalStorageBytes / (1024 * 1024)).toFixed(2)} MB
            </p>
            <p className="text-[11px] text-slate-500">
              Across {data.kpis.totalFilesStored} encrypted/isolated files
            </p>
          </div>
        </div>

        {/* User & Subscription Management */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
          <h2 className="text-base font-bold text-navy-900 dark:text-white">
            User Management (100% Free Access • Zero Personal Resume Exposure)
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2">User</th>
                  <th className="py-2">Role</th>
                  <th className="py-2">Access</th>
                  <th className="py-2">Counts</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5">
                      <p className="font-bold text-navy-900 dark:text-white">{u.name}</p>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-2.5">
                      <select
                        value={u.role}
                        onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })}
                        className="rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-navy-950"
                      >
                        <option value="USER">USER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="py-2.5">
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        FREE FULL ACCESS
                      </span>
                    </td>
                    <td className="py-2.5 text-slate-500">
                      {u._count.resumes} resumes • {u._count.analyses} analyses
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateUser(u.id, { isSuspended: !u.isSuspended })
                          }
                          className={`rounded-lg px-2.5 py-1 font-semibold ${
                            u.isSuspended
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300'
                          }`}
                        >
                          {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                        </button>
                        <button
                          type="button"
                          disabled={
                            deletingUserId === u.id || data.currentAdminId === u.id
                          }
                          title={
                            data.currentAdminId === u.id
                              ? 'Cannot delete your currently signed-in admin account'
                              : `Delete ${u.email}`
                          }
                          onClick={() => handleDeleteUser(u.id, u.email)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingUserId === u.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Model, Prompt, Plan & Template Governance */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">
              Model, Prompt &amp; Plan Configuration
            </h2>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600">Active AI Model Identifier</label>
                <input
                  value={aiModelInput}
                  onChange={(e) => setAiModelInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-navy-950"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600">
                  System Prompt Governance Policy
                </label>
                <textarea
                  rows={2}
                  value={aiPromptNote}
                  onChange={(e) => setAiPromptNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 dark:border-slate-700 dark:bg-navy-950"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveAiAndPlanConfig}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" /> Save Governance Config
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-brand-600" />
              <h2 className="text-base font-bold text-navy-900 dark:text-white">
                Resume Template Management
              </h2>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              {data.templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800"
                >
                  <span className="font-bold">{tpl.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Free
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleTemplate(tpl.id, !tpl.isActive, 'FREE')
                      }
                      className={`rounded px-2.5 py-1 font-bold ${
                        tpl.isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tpl.isActive ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* AI Request Monitor, Error Logs, Payments & Audit Trail */}
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-navy-900">
            <h3 className="font-bold text-navy-900 dark:text-white">
              Recent AI Service Telemetry
            </h3>
            <div className="mt-3 space-y-2">
              {data.recentAiRequests.slice(0, 6).map((r) => (
                <div key={r.id} className="rounded-lg border border-slate-100 p-2 dark:border-slate-800">
                  <div className="flex justify-between font-semibold">
                    <span>{r.serviceName}</span>
                    <span>{r.status}</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {r.model} • {r.latencyMs}ms • ${r.estimatedCostUsd.toFixed(5)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-navy-900">
            <h3 className="font-bold text-navy-900 dark:text-white">
              AI Service Error Logs
            </h3>
            <div className="mt-3 space-y-2">
              {data.errorAiRequests.map((e) => (
                <div key={e.id} className="rounded-lg bg-red-50 p-2 text-red-800">
                  <p className="font-bold">{e.serviceName} Error</p>
                  <p className="text-[11px]">{e.errorMessage}</p>
                </div>
              ))}
              {data.errorAiRequests.length === 0 && (
                <p className="text-slate-500">No AI service errors logged.</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs dark:border-slate-800 dark:bg-navy-900">
            <h3 className="font-bold text-navy-900 dark:text-white">Security Audit Logs</h3>
            <div className="mt-3 space-y-2">
              {data.auditLogs.slice(0, 7).map((log) => (
                <div
                  key={log.id}
                  className="flex justify-between rounded-lg border border-slate-100 p-2 dark:border-slate-800"
                >
                  <span className="font-semibold">{log.action}</span>
                  <span className="text-slate-500">{formatDate(log.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
