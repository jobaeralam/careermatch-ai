'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FreeAccessBanner } from '@/components/ui/FreeAccessBanner';

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const queryEmail = searchParams.get('email') || '';
  const queryCode = searchParams.get('code') || '';
  const queryCopy = searchParams.get('copy') === '1';

  const [email, setEmail] = useState(queryEmail);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const cleanCode = queryCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length === 6) {
      setDigits(cleanCode.split(''));
      if (queryCopy) {
        navigator.clipboard?.writeText(cleanCode).catch(() => {});
        setCopyNotice(`Code ${cleanCode} copied to clipboard and pre-filled below!`);
      }
    }
  }, [queryCode, queryCopy]);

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
    if (index < 5) inputRefs.current[index + 1]?.focus();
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    const code = digits.join('');
    if (!token && code.length !== 6) {
      setError('Enter the 6-digit verification code sent to your email.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          token
            ? { token, newPassword }
            : { email: email.trim().toLowerCase(), code, newPassword }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Password reset failed.');
      } else {
        setMessage(json.message || 'Password updated successfully!');
      }
    } catch {
      setError('Network error. Please try again.');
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

          {message ? (
            <div className="mt-6 space-y-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h1 className="text-xl font-extrabold text-navy-900 dark:text-white">
                Password updated!
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">{message}</p>
              <Link
                href="/login"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] py-2.5 text-sm font-semibold text-white"
              >
                Sign In Now
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-brand-400/30 bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400">
                  <KeyRound className="h-5 w-5" />
                </div>
                <h1 className="mt-3 text-xl font-extrabold text-navy-900 dark:text-white">
                  Verify code &amp; choose new password
                </h1>
              </div>

              {copyNotice && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{copyNotice}</span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {!token && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Account email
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
                            maxLength={6}
                            value={digit}
                            onChange={(e) => handleDigitChange(idx, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(idx, e)}
                            onPaste={handlePaste}
                            className="h-12 w-11 rounded-xl border-2 border-slate-300 bg-white text-center font-mono text-lg font-extrabold text-navy-900 outline-none focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                          />
                        ))}
                      </div>
                    </div>
                  </>
                )}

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
                    placeholder="New password (8+ characters)"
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
                  disabled={loading || (!token && digits.join('').length !== 6)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-50"
                >
                  {loading ? 'Verifying & Saving...' : 'Verify Code & Save New Password'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <Link
                href="/login"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-brand-600 dark:text-slate-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
