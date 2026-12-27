'use client';

import React, { useEffect, useState } from 'react';
import { Bot, Send, CheckCircle2, Sparkles } from 'lucide-react';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  evidence?: string[];
  suggestions?: string[];
}

const STARTER_PROMPTS = [
  'How can I improve my resume?',
  'Which keywords are missing?',
  'Why is my ATS score low?',
  'How can I demonstrate my experience?',
  'What skills should I learn?',
  'Am I qualified for this position?',
  'How can I prepare for an interview?',
];

export default function CareerAssistantPage() {
  const [resumes, setResumes] = useState<Array<{ id: string; title: string }>>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; title: string; company: string | null }>>([]);
  const [resumeId, setResumeId] = useState('');
  const [jobId, setJobId] = useState('');

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      text: 'Hello! Select your resume and target job description above, then ask me anything about missing keywords, score gaps, skill learning paths, or interview readiness. I always separate verified resume evidence from actionable suggestions.',
    },
  ]);

  useEffect(() => {
    Promise.all([fetch('/api/v1/resumes'), fetch('/api/v1/jobs')])
      .then(async ([r, j]) => [await r.json(), await j.json()])
      .then(([rJson, jJson]) => {
        if (rJson.resumes) {
          setResumes(rJson.resumes);
          if (rJson.resumes[0]) setResumeId(rJson.resumes[0].id);
        }
        if (jJson.jobs) {
          setJobs(jJson.jobs);
          if (jJson.jobs[0]) setJobId(jJson.jobs[0].id);
        }
      });
  }, []);

  const askAssistant = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || sending) return;
    setTurns((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/v1/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          resumeId: resumeId || undefined,
          jobDescriptionId: jobId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setTurns((prev) => [
          ...prev,
          { role: 'assistant', text: json.error || 'Could not process question.' },
        ]);
      } else {
        setTurns((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: json.reply.directAnswer,
            evidence: json.reply.verifiedEvidencePoints,
            suggestions: json.reply.actionableSuggestions,
          },
        ]);
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        { role: 'assistant', text: 'Network error contacting CareerMatch Assistant.' },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">
          AI Career Chat Assistant
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Context-aware guidance grounded in your uploaded resume and target job posting—strictly separating verified evidence from suggestions without false eligibility assurances.
        </p>
      </div>

      {/* Context Selector */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-navy-900 sm:grid-cols-2">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500">
            Active Resume Context
          </label>
          <select
            value={resumeId}
            onChange={(e) => setResumeId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            <option value="">Latest Resume</option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500">
            Active Target Job Context
          </label>
          <select
            value={jobId}
            onChange={(e) => setJobId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-navy-950"
          >
            <option value="">Latest Job Description</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} {j.company ? `— ${j.company}` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => askAssistant(p)}
            className="rounded-full border border-brand-200 bg-brand-50/70 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/30 dark:text-brand-300"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Conversation Thread */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-navy-900">
        <div className="max-h-[460px] space-y-4 overflow-y-auto pr-2">
          {turns.map((turn, idx) => (
            <div
              key={idx}
              className={`flex gap-3 ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {turn.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
              )}
              <div
                className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-navy-800 text-white dark:bg-brand-600'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-200'
                }`}
              >
                <p>{turn.text}</p>

                {turn.evidence && turn.evidence.length > 0 && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 dark:border-emerald-900 dark:bg-emerald-950/30">
                    <p className="flex items-center gap-1 font-bold text-emerald-800 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified Resume Evidence:
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-emerald-900 dark:text-emerald-200">
                      {turn.evidence.map((ev, i) => (
                        <li key={i}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {turn.suggestions && turn.suggestions.length > 0 && (
                  <div className="mt-2.5 rounded-xl border border-brand-200 bg-white p-2.5 dark:border-brand-900 dark:bg-navy-900">
                    <p className="flex items-center gap-1 font-bold text-brand-700 dark:text-brand-300">
                      <Sparkles className="h-3.5 w-3.5" /> Actionable Suggestions:
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-700 dark:text-slate-300">
                      {turn.suggestions.map((sg, i) => (
                        <li key={i}>{sg}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askAssistant(input);
          }}
          className="mt-4 flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about missing keywords, score gaps, transferable skills, or interview prep..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950"
          />
          <button
            type="submit"
            disabled={sending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Thinking...' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  );
}
