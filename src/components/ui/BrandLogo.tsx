import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  lightText?: boolean;
}

export function BrandLogo({
  size = 'md',
  showTagline = false,
  lightText = false,
}: BrandLogoProps) {
  const iconDimensions =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const titleSize =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Shield Emblem matching https://www.jobaeralam.com/ (#0284C7 -> #2563EB + #10B981) */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDimensions} shrink-0 drop-shadow-xs`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id="cmJaCrest"
            x1="0"
            y1="0"
            x2="64"
            y2="64"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient
            id="cmJaRing"
            x1="18"
            y1="14"
            x2="48"
            y2="50"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <path
          d="M32 3L58 11.5V31C58 47 47.5 56.8 32 61.5C16.5 56.8 6 47 6 31V11.5L32 3Z"
          fill="url(#cmJaCrest)"
        />
        <rect
          x="17"
          y="15"
          width="24"
          height="32"
          rx="4.5"
          fill="#070D19"
          fillOpacity="0.32"
          stroke="#F8FAFC"
          strokeWidth="2"
        />
        <line
          x1="22"
          y1="23"
          x2="35"
          y2="23"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <line
          x1="22"
          y1="29.5"
          x2="32"
          y2="29.5"
          stroke="#E0F2FE"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <line
          x1="22"
          y1="36"
          x2="29"
          y2="36"
          stroke="#E0F2FE"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle
          cx="42"
          cy="41"
          r="10.5"
          fill="#070D19"
          stroke="url(#cmJaRing)"
          strokeWidth="2.4"
        />
        <path
          d="M37.4 41.2L40.5 44.3L47 37.8"
          stroke="#10B981"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M46 13L47.5 16.5L51 18L47.5 19.5L46 23L44.5 19.5L41 18L44.5 16.5L46 13Z"
          fill="#7DD3FC"
        />
      </svg>

      <div className="leading-tight">
        <div className="flex items-center gap-2">
          <span
            className={`${titleSize} font-extrabold tracking-tight ${
              lightText ? 'text-white' : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            CareerMatch{' '}
            <span className={lightText ? 'text-brand-400' : 'text-brand-700 dark:text-brand-400'}>
              AI
            </span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider ${
              lightText
                ? 'text-emerald-300'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            Created by Jobaer
          </span>
          {showTagline && (
            <span
              className={`hidden text-[10px] font-medium sm:inline ${
                lightText ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              • Your Experience. Your Potential. Your Perfect Resume.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
