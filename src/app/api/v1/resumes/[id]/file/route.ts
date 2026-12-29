import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const prisma = await getDb();

  // Strict owner check: never expose another user's private document
  const resume = await prisma.resume.findFirst({
    where: { id, userId: auth.user.id },
    include: { documentFile: true },
  });

  if (!resume || !resume.documentFile) {
    return NextResponse.json({ error: 'Original file not found' }, { status: 404 });
  }

  if (fs.existsSync(resume.documentFile.storagePath)) {
    const fileBuffer = fs.readFileSync(resume.documentFile.storagePath);
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': resume.documentFile.mimeType || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(
          resume.documentFile.originalName
        )}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  }

  // Serverless fallback: when ephemeral /tmp container recycled, serve preserved rawText source-of-truth from PostgreSQL
  const fallbackName = resume.documentFile.originalName.replace(/\.[^.]+$/, '') + '_extracted.txt';
  return new NextResponse(resume.rawText, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': `attachment; filename="${encodeURIComponent(fallbackName)}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
