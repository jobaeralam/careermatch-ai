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

// Ensure Prisma CLI always sees a valid DATABASE_URL when loading prisma/schema.prisma
// (even on Vercel / Azure CI when DATABASE_URL is not configured yet)
const envPath = path.resolve(process.cwd(), '.env');
if (!cleanDbUrl && !fs.existsSync(envPath)) {
  fs.writeFileSync(envPath, `DATABASE_URL="${FALLBACK_BUILD_DB_URL}"\n`, 'utf8');
  console.log('Created build-time .env placeholder for Prisma schema validation.');
}

const buildEnv = {
  ...process.env,
  DATABASE_URL: cleanDbUrl || FALLBACK_BUILD_DB_URL,
};

function run(command) {
  console.log(`\n> ${command}`);
  execSync(command, {
    stdio: 'inherit',
    env: buildEnv,
  });
}

run('npx prisma generate');

const shouldMigrate =
  process.argv.includes('--migrate') &&
  Boolean(cleanDbUrl) &&
  !isLocalDefault &&
  process.env.USE_EMBEDDED_PG !== 'true';

if (shouldMigrate) {
  try {
    run('npx prisma migrate deploy');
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
