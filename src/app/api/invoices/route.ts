import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  successResponse,
  serverErrorResponse,
  paginatedResponse,
  forbiddenResponse,
} from '@/lib/api-response';
import { requireAuth, isSuperAdmin, isManager } from '@/lib/auth-helpers';
import { getPaginationParams, getSearchParam } from '@/lib/utils';

export async function GET(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isManager(ctx)) return forbiddenResponse('Insufficient permissions');

  const { searchParams } = req.nextUrl;
  const { page, pageSize, skip } = getPaginationParams(searchParams);
  const orgId = searchParams.get('organizationId');
  const status = getSearchParam(searchParams, 'status');

  const organizationId = isSuperAdmin(ctx) ? orgId || undefined : ctx.organizationId || undefined;

  try {
    const where = {
      ...(organizationId && { organizationId }),
      ...(status && { status: status as any }),
    };

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          organization: { select: { id: true, name: true } },
          subscription: { include: { plan: true } },
        },
      }),
      prisma.invoice.count({ where }),
    ]);

    return paginatedResponse(invoices, total, page, pageSize);
  } catch (error) {
    console.error('Get invoices error:', error);
    return serverErrorResponse();
  }
}
