import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb, isUsingExternalPostgres } from '@/lib/db';
import { safeJsonParse } from '@/lib/utils';

export async function GET() {
  let isAuthenticated = false;
  let verifiedFeedback: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    comment: string;
    createdAt: string;
  }> = [];

  try {
    const auth = await getCurrentAuth();
    isAuthenticated = Boolean(auth);

    // Only query verified_reviews when user is authenticated or external Neon DB is connected,
    // avoiding unnecessary embedded WASM cold-start for anonymous landing page visitors.
    if (isAuthenticated || isUsingExternalPostgres()) {
      const prisma = await getDb();
      const setting = await prisma.systemSetting.findUnique({
        where: { key: 'verified_reviews' },
      });
      verifiedFeedback = safeJsonParse(setting?.valueJson, []);
    }
  } catch {
    // Non-blocking landing state fallback
  }

  return NextResponse.json(
    {
      isAuthenticated,
      verifiedFeedback,
    },
    {
      headers: {
        'Cache-Control': 'private, max-age=15, stale-while-revalidate=60',
      },
    }
  );
}
