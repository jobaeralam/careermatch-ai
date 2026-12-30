import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import {
  DEFAULT_STYLE_CONFIG,
  ParsedResumeSchema,
  ResumeStyleConfigSchema,
} from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import { createResumeVersionSnapshot } from '@/services/resume-version-helper';

export async function GET(
  _req: Request,
  context: { params: Promise<{ versionId: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { versionId } = await context.params;
  const prisma = await getDb();

  const version = await prisma.resumeVersion.findFirst({
    where: {
      id: versionId,
      resume: { userId: auth.user.id },
    },
    include: {
      resume: {
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            select: {
              id: true,
              versionNumber: true,
              label: true,
              templateSlug: true,
              updatedAt: true,
            },
          },
        },
      },
      sections: { orderBy: { sortOrder: 'asc' } },
    },
  });

  if (!version) {
    return NextResponse.json({ error: 'Resume version not found' }, { status: 404 });
  }

  return NextResponse.json({
    version: {
      id: version.id,
      resumeId: version.resumeId,
      resumeTitle: version.resume.title,
      isOriginalResume: version.resume.isOriginal,
      versionNumber: version.versionNumber,
      label: version.label,
      templateSlug: version.templateSlug,
      styleConfig: safeJsonParse(version.styleConfigJson, DEFAULT_STYLE_CONFIG),
      contentSnapshot: safeJsonParse(version.contentSnapshotJson, {}),
      sections: version.sections.map((s) => ({
        id: s.id,
        sectionType: s.sectionType,
        title: s.title,
        sortOrder: s.sortOrder,
        isVisible: s.isVisible,
      })),
      shareToken: version.shareToken,
      isShareActive: version.isShareActive,
      allVersions: version.resume.versions,
      allowedTemplateTiers: auth.plan.limits.allowedTemplateTiers,
      allowDocxExport: auth.plan.limits.allowDocxExport,
    },
  });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ versionId: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { versionId } = await context.params;
  const prisma = await getDb();

  const existing = await prisma.resumeVersion.findFirst({
    where: {
      id: versionId,
      resume: { userId: auth.user.id },
    },
    include: { resume: true },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Resume version not found' }, { status: 404 });
  }

  const body = await req.json();
  const parsedContent = body.contentSnapshot
    ? ParsedResumeSchema.parse(body.contentSnapshot)
    : safeJsonParse(existing.contentSnapshotJson, {});
  const styleConfig = body.styleConfig
    ? ResumeStyleConfigSchema.parse(body.styleConfig)
    : safeJsonParse(existing.styleConfigJson, DEFAULT_STYLE_CONFIG);

  const templateSlug = String(body.templateSlug || existing.templateSlug);

  await prisma.resumeVersion.update({
    where: { id: existing.id },
    data: {
      templateSlug,
      label: body.label ? String(body.label).slice(0, 80) : existing.label,
      styleConfigJson: JSON.stringify(styleConfig),
      contentSnapshotJson: JSON.stringify(parsedContent),
    },
  });

  // Update section sortOrder & visibility in parallel
  if (Array.isArray(body.sectionOrder)) {
    await Promise.all(
      body.sectionOrder.map((item: { id?: string; isVisible?: boolean; title?: string }, i: number) =>
        item.id
          ? prisma.resumeSection
              .update({
                where: { id: item.id },
                data: {
                  sortOrder: i,
                  isVisible: Boolean(item.isVisible),
                  title: item.title ? String(item.title).slice(0, 80) : undefined,
                },
              })
              .catch(() => {})
          : Promise.resolve()
      )
    );
  }

  // Also sync verifiedDataJson on derived resumes so analyses reflect latest editor edits
  if (!existing.resume.isOriginal) {
    await prisma.resume.update({
      where: { id: existing.resumeId },
      data: { verifiedDataJson: JSON.stringify(parsedContent) },
    });
  }

  return NextResponse.json({ ok: true, savedAt: new Date().toISOString() });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ versionId: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { versionId } = await context.params;
  const body = await req.json();
  const prisma = await getDb();

  const existing = await prisma.resumeVersion.findFirst({
    where: { id: versionId, resume: { userId: auth.user.id } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Version not found' }, { status: 404 });
  }

  // Toggle revocable private share link
  if (body.action === 'TOGGLE_SHARE') {
    const nextActive = Boolean(body.active);
    const token = existing.shareToken || crypto.randomBytes(18).toString('hex');
    const updated = await prisma.resumeVersion.update({
      where: { id: existing.id },
      data: {
        shareToken: token,
        isShareActive: nextActive,
      },
    });
    return NextResponse.json({
      isShareActive: updated.isShareActive,
      shareUrl: updated.isShareActive ? `/shared/${updated.shareToken}` : null,
    });
  }

  // Save a named checkpoint snapshot in version history
  if (body.action === 'CREATE_CHECKPOINT') {
    const content = ParsedResumeSchema.parse(safeJsonParse(existing.contentSnapshotJson, {}));
    const style = ResumeStyleConfigSchema.parse(
      safeJsonParse(existing.styleConfigJson, DEFAULT_STYLE_CONFIG)
    );
    const created = await createResumeVersionSnapshot({
      resumeId: existing.resumeId,
      label: String(body.label || 'Manual Checkpoint').slice(0, 80),
      parsedData: content,
      templateSlug: existing.templateSlug as never,
      styleConfig: style,
    });
    return NextResponse.json({ versionId: created.id });
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
