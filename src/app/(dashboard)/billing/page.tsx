'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useSearchParams } from 'next/navigation';
import {
  CreditCard,
  CheckCircle,
  Zap,
  Building,
  AlertCircle,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';

const PLANS = [
  {
    type: 'FREE',
    name: 'Free',
    price: 0,
    maxUsers: 5,
    features: ['5 users', 'Basic analytics', 'Email support', '1 GB storage'],
    stripePlanType: null,
  },
  {
    type: 'STARTER',
    name: 'Starter',
    price: 999,
    maxUsers: 25,
    features: ['25 users', 'Advanced analytics', 'Priority support', '10 GB storage', 'API access'],
    stripePlanType: 'STARTER',
    highlight: false,
  },
  {
    type: 'PROFESSIONAL',
    name: 'Professional',
    price: 2999,
    maxUsers: 100,
    features: ['100 users', 'Full analytics', '24/7 support', '100 GB storage', 'API access', 'SSO'],
    stripePlanType: 'PROFESSIONAL',
    highlight: true,
  },
  {
    type: 'ENTERPRISE',
    name: 'Enterprise',
    price: null,
    maxUsers: -1,
    features: ['Unlimited users', 'Custom analytics', 'Dedicated support', 'Unlimited storage', 'SLA'],
    stripePlanType: null,
  },
];

export default function BillingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const success = searchParams.get('success');
  const canceled = searchParams.get('canceled');
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);

  const { data: subData, isLoading } = useQuery({
    queryKey: ['subscriptions'],
    queryFn: () => axios.get('/api/subscriptions').then((r) => r.data.data),
  });

  const activeSubscription = subData?.[0];
  const currentPlanType = activeSubscription?.plan?.type || 'FREE';

  const cancelMutation = useMutation({
    mutationFn: (subId: string) =>
      axios.post('/api/subscriptions/cancel', { subscriptionId: subId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      toast({ title: 'Subscription canceled', description: 'Active until end of billing period.' });
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.response?.data?.message, variant: 'destructive' });
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (subId: string) =>
      axios.post('/api/subscriptions/reactivate', { subscriptionId: subId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscriptions'] });
      toast({ title: 'Subscription reactivated!' });
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.response?.data?.message, variant: 'destructive' });
    },
  });

  const handleCheckout = async (planType: string) => {
    setCheckoutLoading(planType);
    try {
      const { data } = await axios.post('/api/subscriptions', { planType, interval: 'monthly' });
      if (data.data?.url) window.location.href = data.data.url;
    } catch (err: any) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Checkout failed', variant: 'destructive' });
    } finally {
      setCheckoutLoading(null);
    }
  };

  const handlePortal = async () => {
    setPortalLoading(true);
    try {
      const { data } = await axios.post('/api/subscriptions/portal', {});
      if (data.data?.url) window.location.href = data.data.url;
    } catch (err: any) {
      toast({ title: 'Error', description: 'Could not open billing portal', variant: 'destructive' });
    } finally {
      setPortalLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Billing & Subscription</h1>
          <p className="text-muted-foreground">Manage your plan and payment settings</p>
        </div>
        <Button variant="outline" onClick={handlePortal} disabled={portalLoading}>
          {portalLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ExternalLink className="h-4 w-4 mr-2" />}
          Billing Portal
        </Button>
      </div>

      {success && (
        <Alert className="border-green-500 bg-green-50 dark:bg-green-950">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-700 dark:text-green-300">
            Subscription activated successfully! Welcome aboard.
          </AlertDescription>
        </Alert>
      )}

      {canceled && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>Checkout was canceled. No changes were made.</AlertDescription>
        </Alert>
      )}

      {/* Current plan */}
      {activeSubscription && (
        <Card>
          <CardHeader>
            <CardTitle>Current Subscription</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-6 items-start justify-between">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold">{activeSubscription.plan?.name} Plan</span>
                  <Badge variant={activeSubscription.status === 'ACTIVE' ? 'default' : 'secondary'}>
                    {activeSubscription.status}
                  </Badge>
                </div>
                <p className="text-muted-foreground">
                  Renews {formatDate(activeSubscription.currentPeriodEnd)} ·{' '}
                  {formatCurrency(activeSubscription.plan?.priceMonthly || 0)}/month
                </p>
                {activeSubscription.cancelAtPeriodEnd && (
                  <p className="text-orange-600 text-sm">
                    ⚠ Cancels on {formatDate(activeSubscription.currentPeriodEnd)}
                  </p>
                )}
              </div>

              <div className="flex gap-2">
                {activeSubscription.cancelAtPeriodEnd ? (
                  <Button
                    onClick={() => reactivateMutation.mutate(activeSubscription.id)}
                    disabled={reactivateMutation.isPending}
                  >
                    {reactivateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Reactivate
                  </Button>
                ) : (
                  activeSubscription.plan?.type !== 'FREE' && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" className="text-destructive border-destructive hover:bg-destructive/10">
                          Cancel Plan
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Cancel subscription?</AlertDialogTitle>
                          <AlertDialogDescription>
                            You&apos;ll retain access until {formatDate(activeSubscription.currentPeriodEnd)},
                            then be downgraded to the Free plan.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Keep Plan</AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-destructive text-destructive-foreground"
                            onClick={() => cancelMutation.mutate(activeSubscription.id)}
                          >
                            Cancel Subscription
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Plans */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Available Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {PLANS.map((plan) => {
            const isCurrent = plan.type === currentPlanType;
            return (
              <Card
                key={plan.type}
                className={`relative ${plan.highlight ? 'border-indigo-500 ring-1 ring-indigo-500' : ''}`}
              >
                {plan.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="bg-indigo-600 text-white text-xs font-medium px-3 py-1 rounded-full">
                      Most Popular
                    </span>
                  </div>
                )}
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  <div className="mt-2">
                    {plan.price === null ? (
                      <span className="text-2xl font-bold">Custom</span>
                    ) : plan.price === 0 ? (
                      <span className="text-2xl font-bold">Free</span>
                    ) : (
                      <span className="text-2xl font-bold">
                        {formatCurrency(plan.price)}
                        <span className="text-sm font-normal text-muted-foreground">/mo</span>
                      </span>
                    )}
                  </div>
                  <CardDescription>
                    {plan.maxUsers === -1 ? 'Unlimited users' : `Up to ${plan.maxUsers} users`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 mb-6">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-sm">
                        <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <Button className="w-full" variant="outline" disabled>
                      Current Plan
                    </Button>
                  ) : plan.stripePlanType ? (
                    <Button
                      className="w-full"
                      variant={plan.highlight ? 'default' : 'outline'}
                      onClick={() => handleCheckout(plan.stripePlanType!)}
                      disabled={checkoutLoading === plan.stripePlanType}
                    >
                      {checkoutLoading === plan.stripePlanType && (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      )}
                      {currentPlanType === 'FREE' ? 'Upgrade' : 'Switch Plan'}
                    </Button>
                  ) : plan.type === 'ENTERPRISE' ? (
                    <Button className="w-full" variant="outline" asChild>
                      <a href="mailto:sales@saasportal.com">Contact Sales</a>
                    </Button>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
