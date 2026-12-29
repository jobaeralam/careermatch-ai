import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { PrismaClient } from '@/generated/prisma';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PGlite } from '@electric-sql/pglite';
import { RESUME_TEMPLATES } from '@/lib/plans';

class PGliteCompatibleClient {
  private pglite: PGlite;

  constructor(pglite: PGlite) {
    this.pglite = pglite;
  }

  on() {
    return this;
  }

  removeListener() {
    return this;
  }

  release() {
    // No-op for single embedded PGlite instance
  }

  async query(
    queryTextOrConfig:
      | string
      | {
          text: string;
          values?: unknown[];
          rowMode?: 'array' | 'object';
        },
    optionalValues?: unknown[]
  ) {
    const isString = typeof queryTextOrConfig === 'string';
    const sql = isString ? queryTextOrConfig : queryTextOrConfig.text;
    const rawValues = isString
      ? (optionalValues ?? [])
      : (queryTextOrConfig.values ?? optionalValues ?? []);
    const rowMode = !isString && queryTextOrConfig.rowMode === 'array' ? 'array' : 'object';

    const res = await this.pglite.query(sql, rawValues, { rowMode });
    const rows =
      rowMode === 'array'
        ? (res.rows as unknown[][]).map((row) =>
            row.map((cell) => (cell instanceof Date ? cell.toISOString() : cell))
          )
        : res.rows;

    return {
      rows,
      fields: res.fields ?? [],
      rowCount: res.affectedRows ?? rows.length,
    };
  }
}

class PGlitePool extends pg.Pool {
  private compatClient: PGliteCompatibleClient;

  constructor(pglite: PGlite) {
    super({ max: 1 });
    this.compatClient = new PGliteCompatibleClient(pglite);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override async connect(): Promise<any> {
    return this.compatClient;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override async query(queryTextOrConfig: any, values?: any): Promise<any> {
    return this.compatClient.query(queryTextOrConfig, values);
  }

  override async end(): Promise<void> {
    // Managed by singleton lifecycle
  }
}

const globalForDb = globalThis as unknown as {
  prismaPromise?: Promise<PrismaClient>;
  prismaInstance?: PrismaClient;
  pgliteInstance?: PGlite;
};

/**
 * Extracts a clean postgresql:// URL even if the user pasted `psql 'postgresql://...'`
 * or wrapped quotes around the string in Azure/Vercel Environment Variables.
 */
export function extractCleanPostgresUrl(rawInput?: string | null): string {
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

async function initializeEmbeddedPglite(): Promise<PGlite> {
  if (globalForDb.pgliteInstance) {
    return globalForDb.pgliteInstance;
  }

  const { PGlite: PGliteClass } = await import('@electric-sql/pglite');

  const isCloudServerless = Boolean(
    process.env.WEBSITE_SITE_NAME ||
      process.env.FUNCTIONS_WORKER_RUNTIME ||
      process.env.VERCEL
  );

  // On serverless clouds (Vercel / Azure Functions), always use memory:// for embedded PGlite
  // to avoid multi-worker filesystem lock collisions on /tmp across concurrent requests.
  const useMemory = process.env.EMBEDDED_PG_MEMORY === 'true' || isCloudServerless;
  let dataDir = 'memory://';
  if (!useMemory) {
    const configuredDir = path.resolve(
      process.cwd(),
      process.env.EMBEDDED_PG_DATA_DIR || './storage/pgdata'
    );
    try {
      fs.mkdirSync(configuredDir, { recursive: true });
      dataDir = configuredDir;
    } catch {
      dataDir = 'memory://';
    }
  }

  const pglite = new PGliteClass(dataDir);
  await pglite.waitReady;

  const checkTable = await pglite.query<{ exists: boolean }>(
    `SELECT EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'User'
    ) AS "exists";`
  );

  if (!checkTable.rows[0]?.exists) {
    const migrationPath = path.resolve(
      process.cwd(),
      'prisma/migrations/0001_init/migration.sql'
    );
    const rawSql = fs.readFileSync(migrationPath, 'utf8').replace(/^\uFEFF/, '');
    await pglite.exec(rawSql);
  }

  globalForDb.pgliteInstance = pglite;
  return pglite;
}

async function ensureDefaultTemplates(prisma: PrismaClient) {
  const count = await prisma.resumeTemplate.count();
  if (count > 0) return;

  for (let i = 0; i < RESUME_TEMPLATES.length; i++) {
    const tpl = RESUME_TEMPLATES[i];
    await prisma.resumeTemplate.upsert({
      where: { slug: tpl.slug },
      update: {},
      create: {
        slug: tpl.slug,
        name: tpl.name,
        description: tpl.description,
        minTier: tpl.minTier,
        isAtsSingleCol: true,
        layoutConfigJson: JSON.stringify({
          accentDefault: tpl.accentDefault,
          bestFor: tpl.bestFor,
        }),
        isActive: true,
        sortOrder: i,
      },
    });
  }
}

export function isUsingExternalPostgres(): boolean {
  const cleanUrl = extractCleanPostgresUrl(process.env.DATABASE_URL);
  if (!cleanUrl) {
    return false;
  }
  const isLocalDefault =
    cleanUrl.includes('localhost:5432') || cleanUrl.includes('127.0.0.1:5432');

  if (process.env.USE_EMBEDDED_PG === 'true' && isLocalDefault) {
    return false;
  }
  return process.env.USE_EMBEDDED_PG === 'false' || !isLocalDefault;
}

export async function ensureDefaultAdminUser(prisma: PrismaClient) {
  const configuredAdmin = (process.env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
  const targetEmails = Array.from(
    new Set(['admin@careermatch.ai', ...(configuredAdmin ? [configuredAdmin] : [])])
  );

  let adminPasswordHash: string | null = null;
  let primaryUser = null;

  for (const email of targetEmails) {
    let existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) {
      if (!adminPasswordHash) {
        adminPasswordHash = await bcrypt.hash('Admin@CareerMatch2026!', 10);
      }
      try {
        existing = await prisma.user.create({
          data: {
            email,
            name: 'Platform Administrator',
            passwordHash: adminPasswordHash,
            role: 'ADMIN',
            emailVerifiedAt: new Date(),
            aiConsentAcceptedAt: new Date(),
            profile: {
              create: {
                headline: 'CareerMatch AI System Administrator',
                preferredCurrency: 'USD',
              },
            },
            subscription: {
              create: {
                planCode: 'FREE',
                tier: 'FREE',
                status: 'ACTIVE',
                provider: 'SYSTEM',
              },
            },
          },
        });
      } catch (err) {
        console.warn('Admin bootstrap warning:', err);
        existing = await prisma.user.findUnique({ where: { email } });
      }
    }
    if (email === 'admin@careermatch.ai' || !primaryUser) {
      primaryUser = existing;
    }
  }

  return primaryUser;
}

async function createPrismaClient(): Promise<PrismaClient> {
  const useExternal = isUsingExternalPostgres();

  let pool: pg.Pool;
  if (!useExternal) {
    const pglite = await initializeEmbeddedPglite();
    pool = new PGlitePool(pglite);
  } else {
    const cleanConnectionString = extractCleanPostgresUrl(process.env.DATABASE_URL);
    pool = new pg.Pool({
      connectionString: cleanConnectionString,
      ssl: cleanConnectionString.includes('sslmode=') ? { rejectUnauthorized: false } : undefined,
      max: 5,
    });
  }

  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });
  await ensureDefaultTemplates(prisma);
  await ensureDefaultAdminUser(prisma);
  globalForDb.prismaInstance = prisma;
  return prisma;
}

export async function getDb(): Promise<PrismaClient> {
  if (globalForDb.prismaInstance) {
    return globalForDb.prismaInstance;
  }
  if (!globalForDb.prismaPromise) {
    globalForDb.prismaPromise = createPrismaClient().catch((err) => {
      globalForDb.prismaPromise = undefined;
      throw err;
    });
  }
  return globalForDb.prismaPromise;
}
