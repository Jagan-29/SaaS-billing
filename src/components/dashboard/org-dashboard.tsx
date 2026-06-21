'use client';

import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Users, CreditCard, FileText, Activity, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '@/components/dashboard/stat-card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency, formatDate, planLabel } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { RevenueChart } from '@/components/charts/revenue-chart';

export function OrgDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'org'],
    queryFn: () => axios.get('/api/analytics').then((r) => r.data.data),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  const overview = data?.overview || {};
  const subscription = data?.subscription;

  const isPastDue = overview.subscriptionStatus === 'PAST_DUE';
  const isCanceling = subscription?.cancelAtPeriodEnd;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Your organization overview</p>
      </div>

      {isPastDue && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Your subscription payment is past due. Please update your payment method to avoid service interruption.
            <Button variant="link" className="p-0 ml-2 text-destructive-foreground" asChild>
              <a href="/billing">Update billing →</a>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {isCanceling && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Your subscription will be canceled at the end of the current period ({formatDate(subscription.currentPeriodEnd)}).
            <Button variant="link" className="p-0 ml-2" asChild>
              <a href="/billing">Reactivate →</a>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Current Plan"
          value={planLabel(overview.currentPlan || 'FREE')}
          icon={CreditCard}
          description={overview.subscriptionStatus || 'INACTIVE'}
          color="text-indigo-600"
        />
        <StatCard
          title="Team Members"
          value={overview.userCount || 0}
          icon={Users}
          description="Active users"
          color="text-blue-600"
        />
        <StatCard
          title="Total Spent"
          value={formatCurrency(overview.totalSpent || 0)}
          icon={FileText}
          description="All time"
          color="text-green-600"
        />
        <StatCard
          title="Next Renewal"
          value={overview.currentPeriodEnd ? formatDate(overview.currentPeriodEnd) : '—'}
          icon={Activity}
          description="Billing date"
          color="text-orange-600"
        />
      </div>

      {/* Charts & Recent */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Monthly Spending</CardTitle>
              <CardDescription>Payments over the last 6 months</CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueChart data={(data?.monthlyPayments || []).map((p: any) => ({ month: p.month, revenue: p.amount }))} />
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Recent Invoices</CardTitle>
            <CardDescription>Latest billing activity</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {(data?.recentInvoices || []).length === 0 && (
                <p className="text-muted-foreground text-sm text-center py-4">No invoices yet</p>
              )}
              {(data?.recentInvoices || []).map((invoice: any) => (
                <div key={invoice.id} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <p className="text-sm font-medium">{invoice.number || 'Draft'}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(invoice.createdAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{formatCurrency(invoice.amount)}</p>
                    <Badge
                      variant={invoice.status === 'PAID' ? 'default' : 'secondary'}
                      className="text-xs"
                    >
                      {invoice.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
            <Button variant="outline" className="w-full mt-4" asChild>
              <a href="/invoices">View all invoices</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
