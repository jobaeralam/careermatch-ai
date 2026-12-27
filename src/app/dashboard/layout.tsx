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

  return (
    <DashboardShell user={auth.user}>
      {children}
    </DashboardShell>
  );
}
