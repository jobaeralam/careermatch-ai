import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FALLBACK_BUILD_DB_URL =
  'postgresql://build_placeholder:build_placeholder@localhost:5432/careermatch_ai?schema=public';

function extractCleanPostgresUrl(rawInput) {
  const raw = (rawInput || '').trim();
  if (!raw || raw.includes('PASTE_YOUR_NEON') || raw.includes('build_placeholder')) {
    return '';
  }
  const match = raw.match(/postgres(?:ql)?:\/\/[^\s'"]+/i);
  if (!match) {
    return '';
  }
  return match[0].replace(/&?channel_binding=require/g, '');
}

const rawDbUrl = process.env.DATABASE_URL || '';
const cleanDbUrl = extractCleanPostgresUrl(rawDbUrl);
const isLocalDefault =
  cleanDbUrl.includes('localhost:5432') || cleanDbUrl.includes('127.0.0.1:5432');

// Only create a temporary .env file when NOT on Vercel/Azure so runtime process.env.DATABASE_URL
// is never shadowed by a baked-in build-time .env file!
const isCloudBuild = Boolean(
  process.env.VERCEL ||
    process.env.GITHUB_ACTIONS ||
    process.env.WEBSITE_SITE_NAME ||
    process.env.FUNCTIONS_WORKER_RUNTIME
);
const envPath = path.resolve(process.cwd(), '.env');
if (!isCloudBuild && !cleanDbUrl && !fs.existsSync(envPath)) {
  fs.writeFileSync(envPath, `DATABASE_URL="${FALLBACK_BUILD_DB_URL}"\n`, 'utf8');
}

const buildEnv = {
  ...process.env,
  DATABASE_URL: cleanDbUrl || FALLBACK_BUILD_DB_URL,
};

const prismaCliJs = path.resolve(process.cwd(), 'node_modules/prisma/build/index.js');

function runPrisma(args) {
  const cmd = fs.existsSync(prismaCliJs)
    ? `"${process.execPath}" "${prismaCliJs}" ${args}`
    : `npx prisma ${args}`;
  console.log(`\n> prisma ${args}`);
  execSync(cmd, {
    stdio: 'inherit',
    env: buildEnv,
  });
}

runPrisma('generate');

const shouldMigrate =
  process.argv.includes('--migrate') &&
  Boolean(cleanDbUrl) &&
  !isLocalDefault &&
  process.env.USE_EMBEDDED_PG !== 'true';

if (shouldMigrate) {
  try {
    runPrisma('migrate deploy');
  } catch (err) {
    console.warn(
      'Warning: `prisma migrate deploy` skipped/failed during build; continuing with Next.js production build.',
      err instanceof Error ? err.message : err
    );
  }
} else if (process.argv.includes('--migrate')) {
  console.log(
    'No external PostgreSQL DATABASE_URL detected during build — skipping `prisma migrate deploy` (embedded PGlite auto-migrates at runtime).'
  );
}
