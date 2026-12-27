import { getCurrentAuth } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { LandingPage, type GenuineFeedbackItem } from '@/components/landing/LandingPage';
import { safeJsonParse } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let isAuthenticated = false;
  let verifiedFeedback: GenuineFeedbackItem[] = [];

  try {
    const auth = await getCurrentAuth();
    isAuthenticated = Boolean(auth);
    const prisma = await getDb();
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'verified_reviews' },
    });
    verifiedFeedback = safeJsonParse<GenuineFeedbackItem[]>(setting?.valueJson, []);
  } catch (err) {
    console.error('HomePage DB connection warning:', err);
  }

  return (
    <LandingPage
      isAuthenticated={isAuthenticated}
      verifiedFeedback={verifiedFeedback}
    />
  );
}
