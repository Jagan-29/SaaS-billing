'use client';

import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import {
  Building2,
  Users,
  CreditCard,
  TrendingUp,
  DollarSign,
  Activity,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '@/components/dashboard/stat-card';
import { RevenueChart } from '@/components/charts/revenue-chart';
import { SubscriptionDistributionChart } from '@/components/charts/subscription-distribution-chart';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export function SuperAdminDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'super-admin'],
    queryFn: () => axios.get('/api/analytics').then((r) => r.data.data),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  const overview = data?.overview || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Super Admin Dashboard</h1>
        <p className="text-muted-foreground">Platform-wide overview</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(overview.totalRevenue || 0)}
          icon={DollarSign}
          description="All time"
          color="text-green-600"
        />
        <StatCard
          title="Active Orgs"
          value={overview.activeOrgs || 0}
          icon={Building2}
          description={`${overview.totalOrgs || 0} total`}
          color="text-blue-600"
        />
        <StatCard
          title="Total Users"
          value={overview.totalUsers || 0}
          icon={Users}
          description="Active accounts"
          color="text-purple-600"
        />
        <StatCard
          title="Active Subs"
          value={overview.activeSubscriptions || 0}
          icon={CreditCard}
          description="Paid plans"
          color="text-indigo-600"
        />
        <StatCard
          title="Avg Revenue"
          value={
            overview.activeSubscriptions
              ? formatCurrency(
                  Math.round((overview.totalRevenue || 0) / overview.activeSubscriptions)
                )
              : '₹0'
          }
          icon={TrendingUp}
          description="Per subscription"
          color="text-orange-600"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Monthly Revenue</CardTitle>
              <CardDescription>Revenue over the last 6 months</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueChart data={data?.monthlyRevenue || []} />
            </CardContent>
          </Card>
        </div>
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Plan Distribution</CardTitle>
              <CardDescription>Active subscriptions by plan</CardDescription>
            </CardHeader>
            <CardContent>
              <SubscriptionDistributionChart data={data?.subscriptionDistribution || []} />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Payments</CardTitle>
          <CardDescription>Latest successful transactions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {(data?.recentPayments || []).length === 0 && (
              <p className="text-muted-foreground text-sm text-center py-4">No payments yet</p>
            )}
            {(data?.recentPayments || []).map((payment: any) => (
              <div
                key={payment.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                    <DollarSign className="h-4 w-4 text-green-600" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{payment.organization?.name || 'Unknown'}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(payment.createdAt)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{formatCurrency(payment.amount)}</p>
                  <Badge variant="outline" className="text-green-600 border-green-600 text-xs">
                    {payment.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
