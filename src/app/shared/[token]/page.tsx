import { notFound } from 'next/navigation';
import { getDb } from '@/lib/db';
import {
  DEFAULT_STYLE_CONFIG,
  ParsedResumeSchema,
  ResumeStyleConfigSchema,
  type ResumeTemplateSlug,
} from '@/types/domain';
import { safeJsonParse } from '@/lib/utils';
import { ResumePreviewSheet } from '@/components/editor/ResumePreviewSheet';

export const dynamic = 'force-dynamic';

export default async function SharedResumePage(context: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await context.params;
  const prisma = await getDb();

  const version = await prisma.resumeVersion.findFirst({
    where: {
      shareToken: token,
      isShareActive: true,
    },
    include: {
      sections: { orderBy: { sortOrder: 'asc' } },
    },
  });

  if (!version) {
    notFound();
  }

  const parsed = ParsedResumeSchema.parse(safeJsonParse(version.contentSnapshotJson, {}));
  const style = ResumeStyleConfigSchema.parse(
    safeJsonParse(version.styleConfigJson, DEFAULT_STYLE_CONFIG)
  );

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10 dark:bg-navy-950">
      <div className="mx-auto mb-4 max-w-[794px] text-center text-xs text-slate-500">
        Shared via CareerMatch AI • Private Read-Only Candidate Preview
      </div>
      <ResumePreviewSheet
        resume={parsed}
        styleConfig={style}
        templateSlug={version.templateSlug as ResumeTemplateSlug}
        sections={version.sections.map((s) => ({
          id: s.id,
          sectionType: s.sectionType,
          title: s.title,
          isVisible: s.isVisible,
        }))}
      />
    </div>
  );
}
