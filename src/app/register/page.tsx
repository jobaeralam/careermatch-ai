'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, AlertCircle, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FreeAccessBanner } from '@/components/ui/FreeAccessBanner';
import { SixDigitVerifyPanel } from '@/components/auth/SixDigitVerifyPanel';

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [aiConsent, setAiConsent] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  const [deliveryMode, setDeliveryMode] = useState<'resend' | 'smtp' | 'preview' | null>(null);
  const [previewOtpCode, setPreviewOtpCode] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/health')
      .then((r) => r.json())
      .then((d) => {
        if (d?.googleOAuthConfigured) setGoogleEnabled(true);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          aiConsent,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Registration failed.');
      } else if (json.requiresEmailVerification) {
        setDeliveryMode(json.emailDeliveryMode || null);
        setPreviewOtpCode(json.previewOtpCode || null);
        setStep('otp');
      } else {
        router.push('/dashboard');
        router.refresh();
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
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <Link href="/" className="flex items-center justify-center">
            <BrandLogo size="lg" />
          </Link>
          <h1 className="mt-6 text-center text-2xl font-extrabold text-navy-900 dark:text-white">
            {step === 'otp'
              ? 'Verify your email address'
              : 'Create your free CareerMatch AI account'}
          </h1>
          <p className="mt-1 text-center text-xs font-medium text-emerald-700 dark:text-emerald-400">
            It&apos;s fully free — Just Sign up and Enjoy the professional Resume analysis!
          </p>

          {/* 2-Step Progress Indicator */}
          <div className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold">
            <span
              className={`rounded-full px-3 py-0.5 ${
                step === 'form'
                  ? 'bg-brand-600 text-white'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              }`}
            >
              1. Account Details
            </span>
            <span className="text-slate-400">→</span>
            <span
              className={`rounded-full px-3 py-0.5 ${
                step === 'otp'
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-200 text-slate-600 dark:bg-navy-800 dark:text-slate-400'
              }`}
            >
              2. 6-Digit Email Code
            </span>
          </div>
        </div>

        <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-8 shadow-sm dark:border-slate-800 dark:bg-navy-900 sm:px-8">
            {step === 'otp' ? (
              <SixDigitVerifyPanel
                email={email.trim().toLowerCase()}
                initialDeliveryMode={deliveryMode}
                initialPreviewCode={previewOtpCode}
                onVerified={() => {
                  router.push('/dashboard');
                  router.refresh();
                }}
                onChangeEmail={() => {
                  setStep('form');
                  setError(null);
                }}
              />
            ) : (
              <>
                {error && (
                  <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {googleEnabled && (
                  <>
                    <a
                      href="/api/v1/auth/google"
                      className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-navy-800 dark:text-slate-100 dark:hover:bg-navy-700"
                    >
                      Sign up with Google
                    </a>

                    <div className="my-5 flex items-center gap-3">
                      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                      <span className="text-xs text-slate-400">or register with email</span>
                      <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                    </div>
                  </>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Full name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="S M Jobaer Alam"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Email address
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
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Password (8+ characters)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 dark:border-slate-700 dark:bg-navy-950"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={aiConsent}
                      onChange={(e) => setAiConsent(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-brand-600"
                    />
                    <span>
                      <strong>AI Processing Disclosure &amp; Consent:</strong> Enable external AI provider analysis for semantic rewriting (never used for model training; you can disable anytime in Settings to use local deterministic analysis only).
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                  >
                    {loading ? 'Sending 6-digit verification code...' : 'Send 6-Digit Verification Code'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <p className="mt-6 text-center text-xs text-slate-600 dark:text-slate-400">
                  Already have an account?{' '}
                  <Link
                    href="/login"
                    className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Sign in
                  </Link>
                </p>
              </>
            )}

            <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Created by Jobaer • 100% Free • 6-Digit Email Verified</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
