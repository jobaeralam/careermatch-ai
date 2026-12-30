'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FreeAccessBanner } from '@/components/ui/FreeAccessBanner';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<'email' | 'verify' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const sendOtpToEmail = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) return;

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not send verification code.');
      } else {
        setNotice(
          json.message ||
            `We sent a 6-digit verification code to ${email.trim().toLowerCase()}.`
        );
        setDigits(['', '', '', '', '', '']);
        setCooldown(45);
        setStep('verify');
        setTimeout(() => inputRefs.current[0]?.focus(), 60);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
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

    if (clean.length > 1) {
      const sliced = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      for (let i = 0; i < 6; i++) next[i] = sliced[i] || '';
      setDigits(next);
      inputRefs.current[Math.min(5, sliced.length - 1)]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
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
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const handleVerifyAndResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = digits.join('');
    if (code.length !== 6) {
      setError('Please enter all 6 digits of the verification code sent to your email.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code,
          newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Invalid or expired 6-digit verification code.');
      } else {
        setNotice(json.message || 'Password updated successfully!');
        setStep('done');
      }
    } catch {
      setError('Network error while resetting password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-navy-950">
      <FreeAccessBanner isAuthenticated={false} />
      <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-navy-900">
          <div className="flex justify-center">
            <Link href="/">
              <BrandLogo size="md" />
            </Link>
          </div>

          {/* 2-Step Badge Header */}
          {step !== 'done' && (
            <div className="mt-5 flex items-center justify-center gap-2 text-xs font-semibold">
              <span
                className={`rounded-full px-3 py-0.5 ${
                  step === 'email'
                    ? 'bg-brand-600 text-white'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                }`}
              >
                1. Account Email
              </span>
              <span className="text-slate-400">→</span>
              <span
                className={`rounded-full px-3 py-0.5 ${
                  step === 'verify'
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-200 text-slate-600 dark:bg-navy-800 dark:text-slate-400'
                }`}
              >
                2. 6-Digit Email Code
              </span>
            </div>
          )}

          {step === 'email' && (
            <div className="mt-5">
              <h1 className="text-center text-xl font-extrabold text-navy-900 dark:text-white">
                Reset your password
              </h1>
              <p className="mt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                Enter your registered email address and we will send a 6-digit verification code directly to your inbox.
              </p>

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={sendOtpToEmail} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Account email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  {loading ? 'Sending 6-digit code...' : 'Send 6-Digit Verification Code'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {step === 'verify' && (
            <div className="mt-5 space-y-5">
              <div className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-brand-400/30 bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h1 className="mt-3 text-xl font-extrabold text-navy-900 dark:text-white">
                  Enter 6-digit code &amp; new password
                </h1>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Check your inbox (and Spam/Junk folder) for{' '}
                  <strong className="text-brand-600 dark:text-brand-400">{email}</strong>.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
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

              <form onSubmit={handleVerifyAndResetPassword} className="space-y-4">
                <div>
                  <label className="mb-2 block text-center text-xs font-semibold text-slate-700 dark:text-slate-300">
                    6-Digit Verification Code
                  </label>
                  <div className="flex items-center justify-center gap-2">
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
                        aria-label={`Reset verification digit ${idx + 1}`}
                        value={digit}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(idx, e)}
                        onPaste={handlePaste}
                        disabled={loading}
                        className="h-12 w-11 rounded-xl border-2 border-slate-300 bg-white text-center font-mono text-lg font-extrabold text-navy-900 outline-none transition focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950 dark:text-white sm:h-13 sm:w-12"
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    New password (8+ characters)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || digits.join('').length !== 6}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                >
                  {loading ? 'Verifying & Updating Password...' : 'Verify Code & Save New Password'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => void sendOtpToEmail()}
                  disabled={cooldown > 0 || loading}
                  className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 dark:text-brand-400"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend 6-digit code'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep('email');
                    setError(null);
                    setNotice(null);
                  }}
                  className="text-slate-500 hover:text-navy-900 dark:text-slate-400 dark:hover:text-white"
                >
                  Change email
                </button>
              </div>
            </div>
          )}

          {step === 'done' && (
            <div className="mt-6 space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h1 className="text-xl font-extrabold text-navy-900 dark:text-white">
                Password updated!
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {notice || 'Your password has been securely updated.'}
              </p>
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] py-2.5 text-sm font-semibold text-white shadow-sm"
              >
                Continue to Sign In
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}

          {step !== 'done' && (
            <Link
              href="/login"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-600 dark:text-slate-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
