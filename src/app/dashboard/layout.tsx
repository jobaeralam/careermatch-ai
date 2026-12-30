import { redirect } from 'next/navigation';
import { getCurrentAuth } from '@/lib/auth';
import { DashboardShell } from '@/components/dashboard/DashboardShell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getCurrentAuth();
  if (!auth) {
    redirect('/login');
  }

  if (!auth.user.emailVerifiedAt && auth.user.role !== 'ADMIN') {
    redirect(`/verify-email?email=${encodeURIComponent(auth.user.email)}`);
  }

  return (
    <DashboardShell user={auth.user}>
      {children}
    </DashboardShell>
  );
}
