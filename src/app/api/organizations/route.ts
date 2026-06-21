import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  successResponse,
  errorResponse,
  serverErrorResponse,
  paginatedResponse,
  forbiddenResponse,
} from '@/lib/api-response';
import { requireAuth, isSuperAdmin, isOrgAdmin, logAudit } from '@/lib/auth-helpers';
import { getPaginationParams, getSearchParam, generateSlug } from '@/lib/utils';

export async function GET(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  const { searchParams } = req.nextUrl;
  const { page, pageSize, skip } = getPaginationParams(searchParams);
  const search = getSearchParam(searchParams, 'search');
  const status = getSearchParam(searchParams, 'status');

  try {
    if (!isSuperAdmin(ctx)) {
      // Non-super admins can only view their own org
      if (!ctx.organizationId) return successResponse(null);
      const org = await prisma.organization.findUnique({
        where: { id: ctx.organizationId },
        include: {
          _count: { select: { users: true } },
          subscriptions: {
            where: { status: { in: ['ACTIVE', 'TRIALING'] } },
            include: { plan: true },
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
          billingSettings: true,
        },
      });
      return successResponse(org);
    }

    const where = {
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' as const } },
          { slug: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
      ...(status && { status: status as any }),
    };

    const [orgs, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { users: true } },
          subscriptions: {
            where: { status: { in: ['ACTIVE', 'TRIALING'] } },
            include: { plan: true },
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
      prisma.organization.count({ where }),
    ]);

    return paginatedResponse(orgs, total, page, pageSize);
  } catch (error) {
    console.error('Get organizations error:', error);
    return serverErrorResponse();
  }
}

const createOrgSchema = z.object({
  name: z.string().min(2).max(100),
  website: z.string().url().optional(),
  industry: z.string().optional(),
  size: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isSuperAdmin(ctx)) return forbiddenResponse();

  try {
    const body = await req.json();
    const parsed = createOrgSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const { name, ...rest } = parsed.data;
    let slug = generateSlug(name);
    const existing = await prisma.organization.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now()}`;

    const org = await prisma.organization.create({
      data: { name, slug, ...rest },
    });

    // Assign free plan
    const freePlan = await prisma.plan.findUnique({ where: { type: 'FREE' } });
    if (freePlan) {
      await prisma.subscription.create({
        data: {
          organizationId: org.id,
          planId: freePlan.id,
          status: 'ACTIVE',
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        },
      });
    }

    await logAudit('ORG_CREATED', 'Organization', {
      userId: ctx.userId,
      resourceId: org.id,
      newValues: { name, slug },
    });

    return successResponse(org, 201);
  } catch (error) {
    console.error('Create organization error:', error);
    return serverErrorResponse();
  }
}
