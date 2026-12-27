import Link from 'next/link';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { FREE_FULL_ACCESS_PLAN } from '@/lib/plans';

export default function FreePlatformNoticePage() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-xs dark:border-emerald-900 dark:bg-navy-900">
      <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
      <h1 className="mt-4 text-2xl font-extrabold text-navy-900 dark:text-white">
        CareerMatch AI is 100% Free — No Payment Process Required
      </h1>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
        {FREE_FULL_ACCESS_PLAN.tagline}
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-6 py-2.5 text-xs font-semibold text-white"
      >
        Back to Dashboard
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}
