import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: [
    '@electric-sql/pglite',
    'pg',
    'tesseract.js',
    'mammoth',
    'unpdf',
  ],
  experimental: {
    serverActions: {
      bodySizeLimit: '12mb',
    },
  },
};

export default nextConfig;
