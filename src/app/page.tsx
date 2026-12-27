import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { LandingPage, type GenuineFeedbackItem } from '@/components/landing/LandingPage';
import { safeJsonParse } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const auth = await getCurrentAuth();
  const prisma = await getDb();
  const setting = await prisma.systemSetting.findUnique({
    where: { key: 'verified_reviews' },
  });
  const verifiedFeedback = safeJsonParse<GenuineFeedbackItem[]>(setting?.valueJson, []);

  return (
    <LandingPage
      isAuthenticated={Boolean(auth)}
      verifiedFeedback={verifiedFeedback}
    />
  );
}
