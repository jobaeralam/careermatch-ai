import { getDb } from '@/lib/db';
import { currentPeriodKey } from '@/lib/utils';
import type { PlanDefinition } from '@/lib/plans';

export type UsageAction =
  | 'RESUME_UPLOAD'
  | 'JD_ANALYSIS'
  | 'AI_OPTIMIZE'
  | 'PDF_EXPORT'
  | 'DOCX_EXPORT'
  | 'COVER_LETTER'
  | 'INTERVIEW_PREP';

export async function checkQuotaForAction(
  _userId: string,
  _plan: PlanDefinition,
  _action: UsageAction
): Promise<{ allowed: boolean; reason?: string; used?: number; limit?: number }> {
  // CareerMatch AI is 100% free with no paywalls or subscription restrictions
  return { allowed: true };
}

export async function recordUsage(
  userId: string,
  action: UsageAction,
  resourceId?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const prisma = await getDb();
  await prisma.usageRecord.create({
    data: {
      userId,
      action,
      resourceId: resourceId ?? null,
      periodKey: currentPeriodKey(),
      metadata: metadata ? JSON.stringify(metadata) : null,
    },
  });
}
