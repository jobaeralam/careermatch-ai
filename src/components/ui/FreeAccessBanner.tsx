'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, ArrowRight } from 'lucide-react';

interface FreeAccessBannerProps {
  isAuthenticated?: boolean;
}

export function FreeAccessBanner({ isAuthenticated = false }: FreeAccessBannerProps) {
  return (
    <div className="no-print relative overflow-hidden border-b border-brand-400/25 bg-gradient-to-r from-[#0D1526] via-[#111C33] to-[#0D1526] px-4 py-2.5 text-slate-50 shadow-xs">
      {/* Top 2.5px gradient accent line matching jobaeralam.com scroll-progress-bar */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
        style={{
          background: 'linear-gradient(90deg, #38BDF8, #2563EB, #10B981)',
        }}
      />
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-center gap-2 text-center sm:flex-row sm:gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#6EE7B7]">
          <Sparkles className="h-3 w-3 text-[#10B981]" />
          100% Free Forever
        </span>

        <p className="text-xs font-semibold tracking-wide text-slate-100 sm:text-sm">
          It&apos;s fully free — Just Sign up and Enjoy the professional Resume analysis!
        </p>

        <span className="hidden text-xs text-slate-400 md:inline">•</span>

        <span className="text-[11px] font-bold text-[#7DD3FC]">
          Created by Jobaer
        </span>

        <Link
          href={isAuthenticated ? '/dashboard/analyze' : '/register'}
          className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] to-[#0284C7] px-3.5 py-1 text-xs font-bold text-white shadow-sm shadow-blue-600/30 transition hover:from-[#1D4ED8] hover:to-[#0369A1]"
        >
          {isAuthenticated ? 'Analyze Resume Now' : 'Sign Up Free'}
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
