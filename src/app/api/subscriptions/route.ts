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
import {
  createCheckoutSession,
  cancelSubscription,
  reactivateSubscription,
  createPortalSession,
} from '@/lib/stripe';

export async function GET(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  const { searchParams } = req.nextUrl;
  const orgId = searchParams.get('organizationId');

  const organizationId = isSuperAdmin(ctx) ? orgId || undefined : ctx.organizationId || undefined;

  try {
    const subscriptions = await prisma.subscription.findMany({
      where: organizationId ? { organizationId } : {},
      include: {
        plan: true,
        organization: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return successResponse(subscriptions);
  } catch (error) {
    console.error('Get subscriptions error:', error);
    return serverErrorResponse();
  }
}

const checkoutSchema = z.object({
  planType: z.enum(['STARTER', 'PROFESSIONAL', 'ENTERPRISE']),
  interval: z.enum(['monthly', 'yearly']).optional().default('monthly'),
});

export async function POST(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isOrgAdmin(ctx)) return forbiddenResponse();

  if (!ctx.organizationId) return errorResponse('No organization found');

  try {
    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const { planType, interval } = parsed.data;

    const plan = await prisma.plan.findUnique({ where: { type: planType } });
    if (!plan) return notFoundResponse('Plan not found');

    const priceId =
      interval === 'yearly' ? plan.stripePriceIdYearly : plan.stripePriceIdMonthly;

    if (!priceId) {
      return errorResponse('Plan not available for purchase. Please contact support.', 400);
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const session = await createCheckoutSession(
      ctx.organizationId,
      priceId,
      `${appUrl}/billing?success=true`,
      `${appUrl}/billing?canceled=true`
    );

    return successResponse({ url: session.url });
  } catch (error) {
    console.error('Checkout error:', error);
    return serverErrorResponse();
  }
}
