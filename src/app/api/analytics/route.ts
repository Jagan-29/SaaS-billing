import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { successResponse, serverErrorResponse, forbiddenResponse } from '@/lib/api-response';
import { requireAuth, isSuperAdmin, isManager } from '@/lib/auth-helpers';
import { subMonths, startOfMonth, endOfMonth, format } from 'date-fns';

export async function GET(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isManager(ctx)) return forbiddenResponse();

  try {
    if (isSuperAdmin(ctx)) {
      return await getSuperAdminAnalytics();
    }
    return await getOrgAnalytics(ctx.organizationId!);
  } catch (error) {
    console.error('Analytics error:', error);
    return serverErrorResponse();
  }
}

async function getSuperAdminAnalytics() {
  const now = new Date();
  const sixMonthsAgo = subMonths(now, 6);

  const [
    totalOrgs,
    activeOrgs,
    totalUsers,
    activeSubscriptions,
    totalRevenue,
    recentPayments,
    monthlyRevenue,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { isActive: true } }),
    prisma.subscription.count({ where: { status: 'ACTIVE' } }),
    prisma.payment.aggregate({
      where: { status: 'SUCCEEDED' },
      _sum: { amount: true },
    }),
    prisma.payment.findMany({
      where: { status: 'SUCCEEDED' },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { organization: { select: { name: true } } },
    }),
    getMonthlyRevenue(sixMonthsAgo),
  ]);

  const subscriptionsByPlan = await prisma.subscription.groupBy({
    by: ['planId'],
    where: { status: 'ACTIVE' },
    _count: true,
  });

  const planIds = subscriptionsByPlan.map((s: { planId: string }) => s.planId);
  const plans = await prisma.plan.findMany({ where: { id: { in: planIds } } });
  const planMap = Object.fromEntries(plans.map((p: { id: string; name: string }) => [p.id, p.name]));

  const subscriptionDistribution = subscriptionsByPlan.map((s: { planId: string; _count: number }) => ({
    plan: planMap[s.planId] || 'Unknown',
    count: s._count,
  }));

  return successResponse({
    overview: {
      totalOrgs,
      activeOrgs,
      totalUsers,
      activeSubscriptions,
      totalRevenue: totalRevenue._sum.amount || 0,
    },
    monthlyRevenue,
    recentPayments,
    subscriptionDistribution,
  });
}

async function getOrgAnalytics(organizationId: string) {
  const [
    userCount,
    activeSubscription,
    invoices,
    recentInvoices,
    monthlyPayments,
  ] = await Promise.all([
    prisma.user.count({ where: { organizationId, isActive: true } }),
    prisma.subscription.findFirst({
      where: { organizationId, status: { in: ['ACTIVE', 'TRIALING'] } },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.invoice.aggregate({
      where: { organizationId, status: 'PAID' },
      _sum: { amount: true },
    }),
    prisma.invoice.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { subscription: { include: { plan: true } } },
    }),
    getOrgMonthlyPayments(organizationId, subMonths(new Date(), 6)),
  ]);

  return successResponse({
    overview: {
      userCount,
      currentPlan: activeSubscription?.plan?.name || 'Free',
      totalSpent: invoices._sum.amount || 0,
      subscriptionStatus: activeSubscription?.status || 'INACTIVE',
      currentPeriodEnd: activeSubscription?.currentPeriodEnd,
    },
    subscription: activeSubscription,
    recentInvoices,
    monthlyPayments,
  });
}

async function getMonthlyRevenue(from: Date) {
  const payments = await prisma.payment.findMany({
    where: {
      status: 'SUCCEEDED',
      createdAt: { gte: from },
    },
    select: { amount: true, createdAt: true },
  });

  const monthMap = new Map<string, number>();
  for (const payment of payments) {
    const key = format(payment.createdAt, 'MMM yyyy');
    monthMap.set(key, (monthMap.get(key) || 0) + payment.amount);
  }

  const result = [];
  for (let i = 5; i >= 0; i--) {
    const date = subMonths(new Date(), i);
    const key = format(date, 'MMM yyyy');
    result.push({ month: key, revenue: monthMap.get(key) || 0 });
  }
  return result;
}

async function getOrgMonthlyPayments(organizationId: string, from: Date) {
  const payments = await prisma.payment.findMany({
    where: { organizationId, status: 'SUCCEEDED', createdAt: { gte: from } },
    select: { amount: true, createdAt: true },
  });

  const monthMap = new Map<string, number>();
  for (const payment of payments) {
    const key = format(payment.createdAt, 'MMM yyyy');
    monthMap.set(key, (monthMap.get(key) || 0) + payment.amount);
  }

  const result = [];
  for (let i = 5; i >= 0; i--) {
    const date = subMonths(new Date(), i);
    const key = format(date, 'MMM yyyy');
    result.push({ month: key, amount: monthMap.get(key) || 0 });
  }
  return result;
}
