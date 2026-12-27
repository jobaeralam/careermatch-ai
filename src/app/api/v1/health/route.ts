import { NextResponse } from 'next/server';
import { getDb, isUsingExternalPostgres } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const externalPg = isUsingExternalPostgres();
  const hasDatabaseUrl = Boolean((process.env.DATABASE_URL || '').trim());

  try {
    const prisma = await getDb();
    const templateCount = await prisma.resumeTemplate.count();
    return NextResponse.json({
      ok: true,
      mode: externalPg ? 'external-postgresql' : 'embedded-pglite',
      hasDatabaseUrl,
      templateCount,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        mode: externalPg ? 'external-postgresql' : 'embedded-pglite',
        hasDatabaseUrl,
        error: err instanceof Error ? err.message.slice(0, 180) : 'Database error',
      },
      { status: 500 }
    );
  }
}
