import { NextResponse } from 'next/server';
import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { checkQuotaForAction, recordUsage } from '@/lib/quota';
import {
  DEFAULT_STYLE_CONFIG,
  ParsedResumeSchema,
  ResumeStyleConfigSchema,
  type ResumeTemplateSlug,
} from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import {
  generateEditableResumeDocx,
  generatePlainTextResume,
  generateSelectableResumePdf,
  type OrderedSectionConfig,
} from '@/services/export-service';

export async function POST(
  req: Request,
  context: { params: Promise<{ versionId: string }> }
) {
  const auth = await getCurrentAuth();
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { versionId } = await context.params;
  const body = await req.json().catch(() => ({}));
  const format = String(body.format || 'ats-pdf'); // ats-pdf | formatted-pdf | docx | txt
  const pageSizeOverride = body.pageSize === 'A4' || body.pageSize === 'LETTER' ? body.pageSize : undefined;

  const prisma = await getDb();
  const version = await prisma.resumeVersion.findFirst({
    where: { id: versionId, resume: { userId: auth.user.id } },
    include: {
      resume: true,
      sections: { orderBy: { sortOrder: 'asc' } },
    },
  });

  if (!version) {
    return NextResponse.json({ error: 'Resume version not found' }, { status: 404 });
  }

  const parsedResume = ParsedResumeSchema.parse(
    safeJsonParse(version.contentSnapshotJson, {})
  );
  const styleConfig = ResumeStyleConfigSchema.parse({
    ...safeJsonParse(version.styleConfigJson, DEFAULT_STYLE_CONFIG),
    ...(pageSizeOverride ? { pageSize: pageSizeOverride } : {}),
  });

  const sectionOrder: OrderedSectionConfig[] = version.sections.map((s) => ({
    sectionType: s.sectionType,
    title: s.title,
    isVisible: s.isVisible,
  }));

  const safeFileBase = (parsedResume.personalInfo.fullName || version.resume.title || 'Resume')
    .replace(/[^a-zA-Z0-9_-]/g, '_');

  if (format === 'txt') {
    const txt = generatePlainTextResume(parsedResume, sectionOrder);
    return new NextResponse(txt, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="${safeFileBase}_ATS.txt"`,
      },
    });
  }

  if (format === 'docx') {
    const quota = await checkQuotaForAction(auth.user.id, auth.plan, 'DOCX_EXPORT');
    if (!quota.allowed) {
      return NextResponse.json({ error: quota.reason }, { status: 403 });
    }
    const { buffer, parseVerified } = await generateEditableResumeDocx({
      resume: parsedResume,
      style: styleConfig,
      sectionOrder,
    });
    await recordUsage(auth.user.id, 'DOCX_EXPORT', version.id, { parseVerified });
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'Content-Disposition': `attachment; filename="${safeFileBase}.docx"`,
        'X-Export-Parse-Verified': String(parseVerified),
      },
    });
  }

  // PDF Export (ats-pdf or formatted-pdf)
  const quota = await checkQuotaForAction(auth.user.id, auth.plan, 'PDF_EXPORT');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.reason }, { status: 403 });
  }

  const pdfMode = format === 'formatted-pdf' ? 'formatted' : 'ats';
  const { buffer, parseVerified } = await generateSelectableResumePdf({
    resume: parsedResume,
    style: styleConfig,
    templateSlug: version.templateSlug as ResumeTemplateSlug,
    mode: pdfMode,
    sectionOrder,
  });

  await recordUsage(auth.user.id, 'PDF_EXPORT', version.id, {
    mode: pdfMode,
    pageSize: styleConfig.pageSize,
    parseVerified,
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeFileBase}_${
        pdfMode === 'ats' ? 'ATS' : 'Formatted'
      }.pdf"`,
      'X-Export-Parse-Verified': String(parseVerified),
    },
  });
}
