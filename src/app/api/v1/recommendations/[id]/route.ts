import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json();

  const prisma = await getDb();
  const rec = await prisma.recommendation.findFirst({
    where: {
      id,
      analysis: { userId: auth.user.id },
    },
  });

  if (!rec) {
    return NextResponse.json({ error: 'Recommendation not found' }, { status: 404 });
  }

  const nextStatus = ['PENDING', 'ACCEPTED', 'REJECTED', 'EDITED'].includes(body.status)
    ? body.status
    : rec.status;

  const updated = await prisma.recommendation.update({
    where: { id: rec.id },
    data: {
      status: nextStatus,
      userEditedContent:
        body.userEditedContent !== undefined ? String(body.userEditedContent) : rec.userEditedContent,
    },
  });

  return NextResponse.json({ ok: true, recommendation: updated });
}
