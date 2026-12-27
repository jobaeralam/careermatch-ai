'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Undo2,
  Redo2,
  Download,
  Printer,
  Share2,
  Save,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  History,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  DEFAULT_STYLE_CONFIG,
  type ParsedResumeData,
  type ResumeStyleConfig,
  type ResumeTemplateSlug,
} from '@/types/domain';
import { RESUME_TEMPLATES } from '@/lib/plans';
import {
  ResumePreviewSheet,
  type PreviewSectionItem,
} from '@/components/editor/ResumePreviewSheet';

export default function LiveResumeEditorPage() {
  const params = useParams<{ versionId: string }>();
  const router = useRouter();
  const versionId = params.versionId;

  const [resumeTitle, setResumeTitle] = useState('');
  const [content, setContent] = useState<ParsedResumeData | null>(null);
  const [styleConfig, setStyleConfig] = useState<ResumeStyleConfig>(DEFAULT_STYLE_CONFIG);
  const [templateSlug, setTemplateSlug] = useState<ResumeTemplateSlug>('ats-professional');
  const [sections, setSections] = useState<PreviewSectionItem[]>([]);
  const [allVersions, setAllVersions] = useState<
    Array<{ id: string; versionNumber: number; label: string; updatedAt: string }>
  >([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isShareActive, setIsShareActive] = useState(false);

  const [undoStack, setUndoStack] = useState<ParsedResumeData[]>([]);
  const [redoStack, setRedoStack] = useState<ParsedResumeData[]>([]);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved');
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadVersion = useCallback(async () => {
    const res = await fetch(`/api/v1/resume-versions/${versionId}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'Could not load resume version.');
      return;
    }
    const v = json.version;
    setResumeTitle(v.resumeTitle);
    setContent(v.contentSnapshot);
    setStyleConfig(v.styleConfig);
    setTemplateSlug(v.templateSlug);
    setSections(v.sections);
    setAllVersions(v.allVersions);
    setIsShareActive(v.isShareActive);
    setShareUrl(v.isShareActive && v.shareToken ? `/shared/${v.shareToken}` : null);
    setSaveState('saved');
  }, [versionId]);

  useEffect(() => {
    loadVersion();
  }, [loadVersion]);

  const persistChanges = useCallback(
    async (
      nextContent: ParsedResumeData,
      nextStyle: ResumeStyleConfig,
      nextTemplate: ResumeTemplateSlug,
      nextSections: PreviewSectionItem[]
    ) => {
      setSaveState('saving');
      const res = await fetch(`/api/v1/resume-versions/${versionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentSnapshot: nextContent,
          styleConfig: nextStyle,
          templateSlug: nextTemplate,
          sectionOrder: nextSections,
        }),
      });
      if (res.ok) setSaveState('saved');
    },
    [versionId]
  );

  const scheduleAutoSave = (
    nextContent: ParsedResumeData,
    nextStyle: ResumeStyleConfig,
    nextTemplate: ResumeTemplateSlug,
    nextSections: PreviewSectionItem[]
  ) => {
    setSaveState('dirty');
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      persistChanges(nextContent, nextStyle, nextTemplate, nextSections);
    }, 900);
  };

  const updateContentWithHistory = (next: ParsedResumeData) => {
    if (content) {
      setUndoStack((prev) => [...prev.slice(-19), content]);
      setRedoStack([]);
    }
    setContent(next);
    scheduleAutoSave(next, styleConfig, templateSlug, sections);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !content) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, content]);
    setContent(previous);
    scheduleAutoSave(previous, styleConfig, templateSlug, sections);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !content) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, content]);
    setContent(next);
    scheduleAutoSave(next, styleConfig, templateSlug, sections);
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length || !content) return;
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setSections(copy);
    scheduleAutoSave(content, styleConfig, templateSlug, copy);
  };

  const toggleSectionVisibility = (index: number) => {
    if (!content) return;
    const copy = [...sections];
    copy[index] = { ...copy[index], isVisible: !copy[index].isVisible };
    setSections(copy);
    scheduleAutoSave(content, styleConfig, templateSlug, copy);
  };

  const handleExport = async (format: 'ats-pdf' | 'formatted-pdf' | 'docx' | 'txt') => {
    setError(null);
    setExportNotice(null);
    if (content) {
      await persistChanges(content, styleConfig, templateSlug, sections);
    }
    const res = await fetch(`/api/v1/resume-versions/${versionId}/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format, pageSize: styleConfig.pageSize }),
    });

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || 'Export failed.');
      return;
    }

    const parseVerified = res.headers.get('X-Export-Parse-Verified') === 'true';
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `Resume.${format === 'docx' ? 'docx' : format === 'txt' ? 'txt' : 'pdf'}`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setExportNotice(
      `Downloaded ${filename}${
        parseVerified ? ' • Selectable text & machine parsing verified ✓' : ''
      }`
    );
  };

  const handleCreateCheckpoint = async () => {
    if (content) {
      await persistChanges(content, styleConfig, templateSlug, sections);
    }
    const label = window.prompt('Checkpoint version label:', 'Saved Editor Snapshot');
    if (!label) return;
    const res = await fetch(`/api/v1/resume-versions/${versionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CREATE_CHECKPOINT', label }),
    });
    const json = await res.json();
    if (res.ok && json.versionId) {
      router.push(`/dashboard/editor/${json.versionId}`);
    }
  };

  const handleToggleShare = async () => {
    const res = await fetch(`/api/v1/resume-versions/${versionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_SHARE', active: !isShareActive }),
    });
    const json = await res.json();
    if (res.ok) {
      setIsShareActive(json.isShareActive);
      setShareUrl(json.shareUrl);
    }
  };

  if (!content) {
    return <div className="p-8 text-xs text-slate-500">Loading interactive resume editor...</div>;
  }

  return (
    <div className="space-y-5">
      {/* Top Editor Action Toolbar */}
      <div className="no-print flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-navy-900 xl:flex-row xl:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-extrabold text-navy-900 dark:text-white">
              {resumeTitle}
            </h1>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-navy-800 dark:text-slate-300">
              {saveState === 'saving'
                ? 'Auto-saving...'
                : saveState === 'dirty'
                ? 'Unsaved edits'
                : 'All changes saved ✓'}
            </span>
          </div>
          {shareUrl && (
            <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
              Private Share Link Active:{' '}
              <a href={shareUrl} target="_blank" rel="noreferrer" className="font-bold underline">
                {shareUrl}
              </a>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo"
            className="rounded-lg border border-slate-200 p-2 text-xs disabled:opacity-40 dark:border-slate-700"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo"
            className="rounded-lg border border-slate-200 p-2 text-xs disabled:opacity-40 dark:border-slate-700"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleCreateCheckpoint}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
          >
            <Save className="h-3.5 w-3.5" /> Save Version
          </button>

          <button
            type="button"
            onClick={() => handleExport('ats-pdf')}
            className="inline-flex items-center gap-1 rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-700 dark:bg-brand-600"
          >
            <Download className="h-3.5 w-3.5" /> ATS PDF
          </button>

          <button
            type="button"
            onClick={() => handleExport('formatted-pdf')}
            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Download className="h-3.5 w-3.5" /> Styled PDF
          </button>

          <button
            type="button"
            onClick={() => handleExport('docx')}
            className="inline-flex items-center gap-1 rounded-lg border border-brand-300 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 hover:bg-brand-100 dark:border-brand-700 dark:bg-brand-950/40 dark:text-brand-300"
          >
            <Download className="h-3.5 w-3.5" /> DOCX
          </button>

          <button
            type="button"
            onClick={() => handleExport('txt')}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700"
          >
            TXT
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            title="Print Resume"
            className="rounded-lg border border-slate-200 p-2 text-xs hover:bg-slate-50 dark:border-slate-700"
          >
            <Printer className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleShare}
            title="Toggle Revocable Share Link"
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
              isShareActive
                ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
            {isShareActive ? 'Shared' : 'Share'}
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {exportNotice && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Mobile Edit / Preview Switcher */}
      <div className="no-print flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-navy-900 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('edit')}
          className={`flex-1 rounded-lg py-2 text-xs font-bold ${
            mobileTab === 'edit' ? 'bg-navy-800 text-white' : 'text-slate-600'
          }`}
        >
          Edit Content &amp; Design
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex-1 rounded-lg py-2 text-xs font-bold ${
            mobileTab === 'preview' ? 'bg-navy-800 text-white' : 'text-slate-600'
          }`}
        >
          Live Document Preview
        </button>
      </div>

      {/* Desktop Split-Pane Layout */}
      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Editing Panel */}
        <div
          className={`no-print space-y-5 lg:col-span-5 ${
            mobileTab === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Design, Template & Page Size Controls */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Template, Typography &amp; Page Layout
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Template</label>
                <select
                  value={templateSlug}
                  onChange={(e) => {
                    const next = e.target.value as ResumeTemplateSlug;
                    setTemplateSlug(next);
                    scheduleAutoSave(content, styleConfig, next, sections);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
                >
                  {RESUME_TEMPLATES.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Page Size</label>
                <select
                  value={styleConfig.pageSize}
                  onChange={(e) => {
                    const next = {
                      ...styleConfig,
                      pageSize: e.target.value as 'A4' | 'LETTER',
                    };
                    setStyleConfig(next);
                    scheduleAutoSave(content, next, templateSlug, sections);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="LETTER">US Letter (8.5 × 11 in)</option>
                  <option value="A4">International A4 (210 × 297 mm)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Font Family</label>
                <select
                  value={styleConfig.fontFamily}
                  onChange={(e) => {
                    const next = {
                      ...styleConfig,
                      fontFamily: e.target.value as ResumeStyleConfig['fontFamily'],
                    };
                    setStyleConfig(next);
                    scheduleAutoSave(content, next, templateSlug, sections);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                >
                  <option value="Calibri">Calibri (ATS Standard)</option>
                  <option value="Inter">Inter (Modern Clean)</option>
                  <option value="Helvetica">Helvetica / Arial</option>
                  <option value="Georgia">Georgia (Executive Serif)</option>
                  <option value="Roboto Mono">Roboto Mono (Technical)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Font ({styleConfig.fontSizePt}pt)
                  </label>
                  <input
                    type="number"
                    min={9}
                    max={13}
                    step={0.5}
                    value={styleConfig.fontSizePt}
                    onChange={(e) => {
                      const next = { ...styleConfig, fontSizePt: Number(e.target.value || 10.5) };
                      setStyleConfig(next);
                      scheduleAutoSave(content, next, templateSlug, sections);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">Accent</label>
                  <input
                    type="color"
                    value={styleConfig.accentColor}
                    onChange={(e) => {
                      const next = { ...styleConfig, accentColor: e.target.value };
                      setStyleConfig(next);
                      scheduleAutoSave(content, next, templateSlug, sections);
                    }}
                    className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-slate-300"
                  />
                </div>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">
                  Line Spacing ({styleConfig.lineSpacing})
                </label>
                <input
                  type="range"
                  min={1.15}
                  max={1.7}
                  step={0.05}
                  value={styleConfig.lineSpacing}
                  onChange={(e) => {
                    const next = { ...styleConfig, lineSpacing: Number(e.target.value) };
                    setStyleConfig(next);
                    scheduleAutoSave(content, next, templateSlug, sections);
                  }}
                  className="w-full accent-brand-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">
                  Section Gap ({styleConfig.sectionSpacingPx}px)
                </label>
                <input
                  type="range"
                  min={8}
                  max={24}
                  step={2}
                  value={styleConfig.sectionSpacingPx}
                  onChange={(e) => {
                    const next = { ...styleConfig, sectionSpacingPx: Number(e.target.value) };
                    setStyleConfig(next);
                    scheduleAutoSave(content, next, templateSlug, sections);
                  }}
                  className="w-full accent-brand-600"
                />
              </div>
            </div>
          </div>

          {/* Section Rearrangement & Visibility */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Section Order &amp; Optional Sections
            </h2>
            <div className="mt-2.5 space-y-1.5">
              {sections
                .filter((s) => s.sectionType !== 'CONTACT' && s.sectionType !== 'HEADLINE')
                .map((sec) => {
                  const realIdx = sections.findIndex((x) => x.id === sec.id);
                  return (
                    <div
                      key={sec.id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-1.5 text-xs dark:border-slate-800"
                    >
                      <span className={sec.isVisible ? 'font-semibold' : 'text-slate-400 line-through'}>
                        {sec.title}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveSection(realIdx, -1)}
                          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-navy-800"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(realIdx, 1)}
                          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-navy-800"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSectionVisibility(realIdx)}
                          className="rounded p-1 hover:bg-slate-100 dark:hover:bg-navy-800"
                        >
                          {sec.isVisible ? (
                            <Eye className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Content Editors */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <h2 className="text-xs font-bold uppercase tracking-wider text-brand-600">
              Edit Resume Content
            </h2>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                value={content.personalInfo.fullName}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    personalInfo: { ...content.personalInfo, fullName: e.target.value },
                  })
                }
                placeholder="Full Name"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
              />
              <input
                value={content.headline}
                onChange={(e) =>
                  updateContentWithHistory({ ...content, headline: e.target.value })
                }
                placeholder="Professional Headline"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
              <input
                value={content.personalInfo.email}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    personalInfo: { ...content.personalInfo, email: e.target.value },
                  })
                }
                placeholder="Email"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
              <input
                value={content.personalInfo.phone}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    personalInfo: { ...content.personalInfo, phone: e.target.value },
                  })
                }
                placeholder="Phone"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
              <input
                value={content.personalInfo.location}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    personalInfo: { ...content.personalInfo, location: e.target.value },
                  })
                }
                placeholder="Location"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
              <input
                value={content.personalInfo.linkedin}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    personalInfo: { ...content.personalInfo, linkedin: e.target.value },
                  })
                }
                placeholder="LinkedIn URL"
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500">
                Professional Summary
              </label>
              <textarea
                rows={3}
                value={content.professionalSummary}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    professionalSummary: e.target.value,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500">
                Core Competencies (comma-separated)
              </label>
              <input
                value={content.coreCompetencies.join(', ')}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    coreCompetencies: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500">
                Technical Skills (comma-separated)
              </label>
              <textarea
                rows={2}
                value={content.technicalSkills.join(', ')}
                onChange={(e) =>
                  updateContentWithHistory({
                    ...content,
                    technicalSkills: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-navy-950"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-500">Work Experience</label>
                <button
                  type="button"
                  onClick={() =>
                    updateContentWithHistory({
                      ...content,
                      workExperience: [
                        ...content.workExperience,
                        {
                          id: crypto.randomUUID(),
                          jobTitle: 'Job Title',
                          company: 'Company',
                          location: '',
                          startDate: '2023',
                          endDate: 'Present',
                          isCurrent: true,
                          responsibilities: ['Describe verified accomplishment or responsibility'],
                          achievements: [],
                        },
                      ],
                    })
                  }
                  className="text-xs font-bold text-brand-600"
                >
                  + Add Role
                </button>
              </div>
              <div className="mt-2 space-y-2.5">
                {content.workExperience.map((exp, idx) => (
                  <div
                    key={exp.id || idx}
                    className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={exp.jobTitle}
                        onChange={(e) => {
                          const next = [...content.workExperience];
                          next[idx] = { ...exp, jobTitle: e.target.value };
                          updateContentWithHistory({ ...content, workExperience: next });
                        }}
                        placeholder="Title"
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-navy-950"
                      />
                      <input
                        value={exp.company}
                        onChange={(e) => {
                          const next = [...content.workExperience];
                          next[idx] = { ...exp, company: e.target.value };
                          updateContentWithHistory({ ...content, workExperience: next });
                        }}
                        placeholder="Company"
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-navy-950"
                      />
                    </div>
                    <textarea
                      rows={3}
                      value={[...exp.responsibilities, ...exp.achievements].join('\n')}
                      onChange={(e) => {
                        const next = [...content.workExperience];
                        next[idx] = {
                          ...exp,
                          responsibilities: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                          achievements: [],
                        };
                        updateContentWithHistory({ ...content, workExperience: next });
                      }}
                      className="mt-2 w-full rounded border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-navy-950"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Version History Switcher / Restore */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-navy-900">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <History className="h-3.5 w-3.5" />
              Version History ({allVersions.length})
            </div>
            <div className="mt-2.5 space-y-1.5">
              {allVersions.map((ver) => (
                <button
                  key={ver.id}
                  type="button"
                  onClick={() => router.push(`/dashboard/editor/${ver.id}`)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs ${
                    ver.id === versionId
                      ? 'bg-brand-50 font-bold text-brand-700 dark:bg-brand-950/40 dark:text-brand-300'
                      : 'hover:bg-slate-50 dark:hover:bg-navy-800'
                  }`}
                >
                  <span>
                    v{ver.versionNumber} — {ver.label}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {ver.id === versionId ? 'Current' : 'Open / Restore'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Live Document Preview */}
        <div
          className={`lg:sticky lg:top-20 lg:col-span-7 ${
            mobileTab === 'edit' ? 'hidden lg:block' : 'block'
          }`}
        >
          <ResumePreviewSheet
            resume={content}
            styleConfig={styleConfig}
            templateSlug={templateSlug}
            sections={sections}
          />
        </div>
      </div>
    </div>
  );
}
