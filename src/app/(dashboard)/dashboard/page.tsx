import { auth } from '@/auth';
import { UserRole } from '@prisma/client';
import { SuperAdminDashboard } from '@/components/dashboard/super-admin-dashboard';
import { OrgDashboard } from '@/components/dashboard/org-dashboard';

export default async function DashboardPage() {
  const session = await auth();
  const role = (session?.user as any)?.role as UserRole;

  if (role === UserRole.SUPER_ADMIN) {
    return <SuperAdminDashboard />;
  }

  return <OrgDashboard />;
}
