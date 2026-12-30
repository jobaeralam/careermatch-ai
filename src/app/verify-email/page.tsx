'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { FreeAccessBanner } from '@/components/ui/FreeAccessBanner';
import { SixDigitVerifyPanel } from '@/components/auth/SixDigitVerifyPanel';

function VerifyEmailInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const queryEmail = searchParams.get('email') || '';
  const queryMode = searchParams.get('mode') as 'resend' | 'smtp' | 'preview' | null;
  const queryPreview = searchParams.get('preview') || null;

  const [email, setEmail] = useState(queryEmail);
  const [loadingSession, setLoadingSession] = useState(!token && !queryEmail);
  const [tokenStatus, setTokenStatus] = useState<'verifying' | 'ok' | 'error'>('verifying');
  const [tokenMessage, setTokenMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (token) {
      fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
        .then(async (res) => {
          const json = await res.json();
          if (res.ok) {
            setTokenStatus('ok');
            setTokenMessage(json.message || 'Email verified.');
          } else {
            setTokenStatus('error');
            setTokenMessage(json.error || 'Verification failed.');
          }
        })
        .catch(() => {
          setTokenStatus('error');
          setTokenMessage('Network error during verification.');
        });
      return;
    }

    if (!queryEmail) {
      fetch('/api/v1/auth/me')
        .then((r) => r.json())
        .then((json) => {
          if (json?.user?.emailVerifiedAt) {
            router.replace('/dashboard');
            return;
          }
          if (json?.user?.email) {
            setEmail(json.user.email);
          }
        })
        .catch(() => {})
        .finally(() => setLoadingSession(false));
    }
  }, [queryEmail, router, token]);

  if (token) {
    return (
      <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 dark:bg-navy-950">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-navy-900">
          {tokenStatus === 'ok' ? (
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          ) : (
            <AlertCircle className="mx-auto h-10 w-10 text-brand-600" />
          )}
          <h1 className="mt-4 text-lg font-extrabold text-navy-900 dark:text-white">
            {tokenMessage}
          </h1>
          <Link
            href="/dashboard"
            className="mt-6 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Continue to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-navy-950">
      <FreeAccessBanner isAuthenticated={false} />
      <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <Link href="/" className="flex items-center justify-center">
            <BrandLogo size="lg" />
          </Link>
        </div>

        <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-8 shadow-sm dark:border-slate-800 dark:bg-navy-900 sm:px-8">
            {loadingSession ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Checking account verification status...
              </p>
            ) : email ? (
              <SixDigitVerifyPanel
                email={email}
                initialDeliveryMode={queryMode}
                initialPreviewCode={queryPreview}
                onVerified={() => {
                  router.push('/dashboard');
                  router.refresh();
                }}
              />
            ) : (
              <div className="space-y-4 text-center">
                <h1 className="text-lg font-extrabold text-navy-900 dark:text-white">
                  Verify your email address
                </h1>
                <p className="text-xs text-slate-500">
                  Create your free account or sign in first to receive your 6-digit verification code.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <Link
                    href="/register"
                    className="rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    Create Free Account
                  </Link>
                  <Link
                    href="/login"
                    className="rounded-xl border border-slate-300 px-5 py-2.5 text-xs font-semibold dark:border-slate-700"
                  >
                    Sign In
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading verification...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
