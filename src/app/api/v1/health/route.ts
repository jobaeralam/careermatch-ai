import { NextResponse } from 'next/server';
import {
  extractCleanPostgresUrl,
  getDb,
  isUsingExternalPostgres,
} from '@/lib/db';
import { isEmailDeliveryConfigured } from '@/services/email-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const rawDbEnv = (process.env.DATABASE_URL || '').trim();
  const cleanUrl = extractCleanPostgresUrl(rawDbEnv);
  const externalPg = isUsingExternalPostgres();
  const googleOAuthConfigured = Boolean((process.env.GOOGLE_CLIENT_ID || '').trim());
  const emailDeliveryConfigured = isEmailDeliveryConfigured();

  const databaseUrlWarning =
    rawDbEnv && !cleanUrl
      ? 'DATABASE_URL is set in Azure but does not contain a valid postgresql:// URL (check for placeholder text like PASTE_YOUR_NEON_URL_HERE).'
      : null;

  // Fast-path health response (<5ms): avoids waking embedded WASM DB just for login/register UI capability checks!
  if (!externalPg) {
    return NextResponse.json(
      {
        ok: true,
        mode: 'embedded-pglite',
        hasDatabaseUrl: false,
        databaseUrlWarning,
        googleOAuthConfigured,
        emailDeliveryConfigured,
        templateCount: 6,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
        },
      }
    );
  }

  try {
    const prisma = await getDb();
    const templateCount = await prisma.resumeTemplate.count();
    return NextResponse.json(
      {
        ok: true,
        mode: 'external-postgresql',
        hasDatabaseUrl: Boolean(cleanUrl),
        databaseUrlWarning,
        googleOAuthConfigured,
        emailDeliveryConfigured,
        templateCount,
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mode: externalPg ? 'external-postgresql' : 'embedded-pglite',
        hasDatabaseUrl: Boolean(cleanUrl),
        databaseUrlWarning,
        googleOAuthConfigured,
        error: err instanceof Error ? err.message.slice(0, 200) : 'Database error',
      },
      { status: 500 }
    );
  }
}
