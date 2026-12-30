import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: [
    '@prisma/client',
    '@prisma/adapter-pg',
    '@electric-sql/pglite',
    'pg',
    'nodemailer',
    'tesseract.js',
    'mammoth',
    'unpdf',
  ],
  outputFileTracingIncludes: {
    '/api/**/*': [
      './src/generated/prisma/*.js',
      './src/generated/prisma/*.wasm',
      './src/generated/prisma/runtime/client.js',
      './prisma/migrations/0001_init/migration.sql',
    ],
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
    serverActions: {
      bodySizeLimit: '12mb',
    },
  },
};

export default nextConfig;
