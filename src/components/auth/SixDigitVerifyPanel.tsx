'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  MailCheck,
  RefreshCw,
  ArrowLeft,
  Info,
} from 'lucide-react';

interface SixDigitVerifyPanelProps {
  email: string;
  initialDeliveryMode?: 'resend' | 'smtp' | 'preview' | null;
  initialPreviewCode?: string | null;
  onVerified: () => void;
  onChangeEmail?: () => void;
}

export function SixDigitVerifyPanel({
  email,
  initialDeliveryMode = null,
  initialPreviewCode = null,
  onVerified,
  onChangeEmail,
}: SixDigitVerifyPanelProps) {
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<string | null>(initialDeliveryMode);
  const [previewCode, setPreviewCode] = useState<string | null>(initialPreviewCode);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const submitCode = async (fullCode: string) => {
    if (fullCode.length !== 6 || !/^\d{6}$/.test(fullCode)) {
      setError('Please enter all 6 digits of your verification code.');
      return;
    }

    setVerifying(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          code: fullCode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Invalid or expired 6-digit verification code.');
      } else {
        setNotice(json.message || 'Email verified! Opening your workspace...');
        onVerified();
      }
    } catch {
      setError('Network error while verifying code. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    const clean = rawValue.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    // Handle multi-digit paste or mobile autofill directly into any box
    if (clean.length > 1) {
      const sliced = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) {
        next[i] = sliced[i] || '';
      }
      setDigits(next);
      const focusIdx = Math.min(5, sliced.length);
      inputRefs.current[focusIdx]?.focus();
      if (sliced.length === 6) {
        void submitCode(sliced.join(''));
      }
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);

    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    const joined = next.join('');
    if (joined.length === 6 && !next.includes('')) {
      void submitCode(joined);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
    if (pasted.length === 6) {
      void submitCode(pasted);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch('/api/v1/auth/verify-email', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not resend verification code.');
      } else if (json.alreadyVerified) {
        onVerified();
      } else {
        setDigits(['', '', '', '', '', '']);
        setCooldown(45);
        if (json.emailDeliveryMode) setDeliveryMode(json.emailDeliveryMode);
        setPreviewCode(json.previewOtpCode || null);
        setNotice(json.message || `Sent a fresh 6-digit code to ${email}.`);
        inputRefs.current[0]?.focus();
      }
    } catch {
      setError('Network error while resending code.');
    } finally {
      setResending(false);
    }
  };

  const handleAutofillPreview = () => {
    if (!previewCode) return;
    const chars = previewCode.slice(0, 6).split('');
    setDigits(chars);
    void submitCode(chars.join(''));
  };

  return (
    <div className="space-y-5">
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-400/30 bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400">
          <MailCheck className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-extrabold text-navy-900 dark:text-white">
          Enter your 6-digit verification code
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
          {deliveryMode === 'preview' ? (
            <>
              Verification code generated for <strong className="text-brand-600 dark:text-brand-400">{email}</strong>
            </>
          ) : (
            <>
              We sent a 6-digit verification code to{' '}
              <strong className="text-brand-600 dark:text-brand-400">{email}</strong>. It expires in 15 minutes.
            </>
          )}
        </p>
      </div>

      {previewCode && (
        <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 p-3.5 text-xs text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-bold">Instant Verification Code (SMTP/Resend not configured yet)</p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  Add <code className="rounded bg-amber-200/60 px-1 dark:bg-amber-900/60">SMTP_HOST</code> or{' '}
                  <code className="rounded bg-amber-200/60 px-1 dark:bg-amber-900/60">RESEND_API_KEY</code> in environment variables for live inbox delivery. Your active 6-digit code is:
                </p>
              </div>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between rounded-lg border border-amber-300 bg-white px-3.5 py-2 dark:border-amber-800 dark:bg-navy-950">
            <span className="font-mono text-lg font-extrabold tracking-[0.28em] text-brand-700 dark:text-brand-400">
              {previewCode}
            </span>
            <button
              type="button"
              onClick={handleAutofillPreview}
              className="rounded-lg bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-3 py-1 text-[11px] font-bold text-white hover:opacity-95"
            >
              Auto-Fill &amp; Verify
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitCode(digits.join(''));
        }}
        className="space-y-5"
      >
        <div className="flex items-center justify-center gap-2 sm:gap-2.5">
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={idx === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              aria-label={`Verification digit ${idx + 1}`}
              value={digit}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onPaste={handlePaste}
              disabled={verifying}
              className="h-12 w-11 rounded-xl border-2 border-slate-300 bg-white text-center font-mono text-lg font-extrabold text-navy-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-navy-950 dark:text-white sm:h-14 sm:w-12 sm:text-xl"
            />
          ))}
        </div>

        <button
          type="submit"
          disabled={verifying || digits.join('').length !== 6}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
        >
          {verifying ? 'Verifying 6-Digit Code...' : 'Verify Email & Enter Workspace'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 dark:text-brand-400"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
          {resending
            ? 'Sending new code...'
            : cooldown > 0
            ? `Resend code in ${cooldown}s`
            : 'Resend 6-digit code'}
        </button>

        {onChangeEmail && (
          <button
            type="button"
            onClick={onChangeEmail}
            className="inline-flex items-center gap-1 text-slate-500 hover:text-navy-900 dark:text-slate-400 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Change email
          </button>
        )}
      </div>
    </div>
  );
}
