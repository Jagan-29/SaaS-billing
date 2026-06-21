import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  successResponse,
  errorResponse,
  serverErrorResponse,
  notFoundResponse,
  forbiddenResponse,
} from '@/lib/api-response';
import { requireAuth, isSuperAdmin, isOrgAdmin, logAudit } from '@/lib/auth-helpers';
import { OrgStatus } from '@prisma/client';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  if (!isSuperAdmin(ctx) && ctx.organizationId !== params.id) return forbiddenResponse();

  try {
    const org = await prisma.organization.findUnique({
      where: { id: params.id },
      include: {
        _count: { select: { users: true, invoices: true } },
        subscriptions: {
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        billingSettings: true,
      },
    });

    if (!org) return notFoundResponse('Organization not found');
    return successResponse(org);
  } catch (error) {
    console.error('Get org error:', error);
    return serverErrorResponse();
  }
}

const updateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  website: z.string().url().optional().nullable(),
  industry: z.string().optional().nullable(),
  size: z.string().optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
  status: z.nativeEnum(OrgStatus).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  const canEdit =
    isSuperAdmin(ctx) ||
    (isOrgAdmin(ctx) && ctx.organizationId === params.id);

  if (!canEdit) return forbiddenResponse();

  try {
    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const data = parsed.data;

    // Only super admin can suspend
    if (data.status && !isSuperAdmin(ctx)) {
      return forbiddenResponse('Cannot change organization status');
    }

    const org = await prisma.organization.findUnique({ where: { id: params.id } });
    if (!org) return notFoundResponse();

    const updated = await prisma.organization.update({
      where: { id: params.id },
      data,
    });

    await logAudit('ORG_UPDATED', 'Organization', {
      userId: ctx.userId,
      organizationId: params.id,
      resourceId: params.id,
      oldValues: { name: org.name, status: org.status },
      newValues: data,
    });

    return successResponse(updated);
  } catch (error) {
    console.error('Update org error:', error);
    return serverErrorResponse();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isSuperAdmin(ctx)) return forbiddenResponse();

  try {
    const org = await prisma.organization.findUnique({ where: { id: params.id } });
    if (!org) return notFoundResponse();

    await prisma.organization.update({
      where: { id: params.id },
      data: { status: OrgStatus.DELETED },
    });

    await logAudit('ORG_DELETED', 'Organization', {
      userId: ctx.userId,
      resourceId: params.id,
    });

    return successResponse({ message: 'Organization deleted' });
  } catch (error) {
    console.error('Delete org error:', error);
    return serverErrorResponse();
  }
}
