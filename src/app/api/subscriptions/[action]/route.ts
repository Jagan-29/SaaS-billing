import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  successResponse,
  errorResponse,
  serverErrorResponse,
  forbiddenResponse,
  notFoundResponse,
} from '@/lib/api-response';
import { requireAuth, isOrgAdmin, isSuperAdmin, logAudit } from '@/lib/auth-helpers';
import { cancelSubscription, reactivateSubscription, createPortalSession } from '@/lib/stripe';

export async function POST(req: NextRequest, { params }: { params: { action: string } }) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isOrgAdmin(ctx)) return forbiddenResponse();

  const { action } = params;

  try {
    const body = await req.json().catch(() => ({}));
    const subscriptionId = body.subscriptionId;

    if (action === 'portal') {
      if (!ctx.organizationId) return errorResponse('No organization');
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const session = await createPortalSession(ctx.organizationId, `${appUrl}/billing`);
      return successResponse({ url: session.url });
    }

    if (!subscriptionId) return errorResponse('subscriptionId is required');

    const subscription = await prisma.subscription.findUnique({
      where: { id: subscriptionId },
    });

    if (!subscription) return notFoundResponse('Subscription not found');
    if (!isSuperAdmin(ctx) && subscription.organizationId !== ctx.organizationId) {
      return forbiddenResponse();
    }

    if (action === 'cancel') {
      const immediately = body.immediately === true;

      if (subscription.stripeSubscriptionId) {
        await cancelSubscription(subscription.stripeSubscriptionId, immediately);
      }

      await prisma.subscription.update({
        where: { id: subscriptionId },
        data: immediately
          ? { status: 'CANCELED', canceledAt: new Date() }
          : { cancelAtPeriodEnd: true },
      });

      await logAudit('SUBSCRIPTION_CANCELED', 'Subscription', {
        userId: ctx.userId,
        organizationId: subscription.organizationId,
        resourceId: subscriptionId,
        newValues: { immediately },
      });

      return successResponse({ message: 'Subscription canceled' });
    }

    if (action === 'reactivate') {
      if (!subscription.stripeSubscriptionId) {
        return errorResponse('Cannot reactivate — no Stripe subscription found');
      }

      await reactivateSubscription(subscription.stripeSubscriptionId);
      await prisma.subscription.update({
        where: { id: subscriptionId },
        data: { cancelAtPeriodEnd: false, status: 'ACTIVE' },
      });

      await logAudit('SUBSCRIPTION_REACTIVATED', 'Subscription', {
        userId: ctx.userId,
        organizationId: subscription.organizationId,
        resourceId: subscriptionId,
      });

      return successResponse({ message: 'Subscription reactivated' });
    }

    return errorResponse('Unknown action', 400);
  } catch (error) {
    console.error('Subscription action error:', error);
    return serverErrorResponse();
  }
}
