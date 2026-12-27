import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Exact surface & background hierarchy from https://www.jobaeralam.com/
        navy: {
          50: '#F1F5F9',
          100: '#E2E8F0',
          500: '#1E3A5F',
          700: '#16233E', // --bg-elevated
          800: '#111C33', // --bg-surface-alt
          900: '#0D1526', // --bg-surface
          950: '#070D19', // --bg-page
        },
        // Exact Azure Blue & Sky Cyan accent palette from https://www.jobaeralam.com/
        brand: {
          50: '#F0F9FF',
          100: '#E0F2FE',
          200: '#BAE6FD',
          300: '#7DD3FC', // --badge-blue-text
          400: '#38BDF8', // --accent-sky (dark)
          500: '#0EA5E9',
          600: '#2563EB', // --accent-blue
          700: '#0284C7', // --accent-sky (light / gradient stop)
          800: '#1D4ED8', // --accent-blue-hover
          900: '#0C4A6E',
          950: '#082F49',
        },
        match: {
          positive: '#10B981', // --accent-emerald
          improve: '#F59E0B',
          critical: '#EF4444',
        },
      },
      fontFamily: {
        sans: [
          '"Segoe UI"',
          '-apple-system',
          'BlinkMacSystemFont',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          '"Fira Code"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
