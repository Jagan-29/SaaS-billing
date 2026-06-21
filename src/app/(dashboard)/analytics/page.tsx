'use client';

import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useSession } from 'next-auth/react';
import { BarChart3, TrendingUp, Users, CreditCard, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RevenueChart } from '@/components/charts/revenue-chart';
import { SubscriptionDistributionChart } from '@/components/charts/subscription-distribution-chart';
import { StatCard } from '@/components/dashboard/stat-card';
import { formatCurrency } from '@/lib/utils';

export default function AnalyticsPage() {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;

  const { data, isLoading } = useQuery({
    queryKey: ['analytics'],
    queryFn: () => axios.get('/api/analytics').then((r) => r.data.data),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isSuperAdmin = role === 'SUPER_ADMIN';
  const overview = data?.overview || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-muted-foreground">
          {isSuperAdmin ? 'Platform-wide metrics and insights' : 'Your organization metrics'}
        </p>
      </div>

      {isSuperAdmin ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Total Revenue" value={formatCurrency(overview.totalRevenue || 0)} icon={TrendingUp} color="text-green-600" />
            <StatCard title="Active Orgs" value={overview.activeOrgs || 0} icon={BarChart3} color="text-blue-600" />
            <StatCard title="Total Users" value={overview.totalUsers || 0} icon={Users} color="text-purple-600" />
            <StatCard title="Active Subscriptions" value={overview.activeSubscriptions || 0} icon={CreditCard} color="text-indigo-600" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Monthly Revenue</CardTitle>
                  <CardDescription>Platform revenue over the last 6 months</CardDescription>
                </CardHeader>
                <CardContent>
                  <RevenueChart data={data?.monthlyRevenue || []} />
                </CardContent>
              </Card>
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Subscription Distribution</CardTitle>
                <CardDescription>Active subscriptions by plan</CardDescription>
              </CardHeader>
              <CardContent>
                <SubscriptionDistributionChart data={data?.subscriptionDistribution || []} />
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Team Members" value={overview.userCount || 0} icon={Users} color="text-blue-600" />
            <StatCard title="Current Plan" value={overview.currentPlan || 'Free'} icon={CreditCard} color="text-indigo-600" />
            <StatCard title="Total Spent" value={formatCurrency(overview.totalSpent || 0)} icon={TrendingUp} color="text-green-600" />
            <StatCard title="Status" value={overview.subscriptionStatus || 'INACTIVE'} icon={BarChart3} color="text-purple-600" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Monthly Payments</CardTitle>
              <CardDescription>Your billing history over the last 6 months</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueChart
                data={(data?.monthlyPayments || []).map((p: any) => ({ month: p.month, revenue: p.amount }))}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
