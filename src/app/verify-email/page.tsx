'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle } from 'lucide-react';

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'verifying' | 'ok' | 'error'>('verifying');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }
    fetch('/api/v1/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (res.ok) {
          setStatus('ok');
          setMessage(json.message || 'Email verified.');
        } else {
          setStatus('error');
          setMessage(json.error || 'Verification failed.');
        }
      })
      .catch(() => {
        setStatus('error');
        setMessage('Network error during verification.');
      });
  }, [token]);

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 dark:bg-navy-950">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-navy-900">
        {status === 'ok' ? (
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        ) : (
          <AlertCircle className="mx-auto h-10 w-10 text-brand-600" />
        )}
        <h1 className="mt-4 text-lg font-extrabold text-navy-900 dark:text-white">{message}</h1>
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

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Verifying...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
