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
import { requireAuth, isOrgAdmin, isSuperAdmin, logAudit } from '@/lib/auth-helpers';
import { UserRole } from '@prisma/client';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  try {
    const user = await prisma.user.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        avatarUrl: true,
        emailVerified: true,
        lastLoginAt: true,
        createdAt: true,
        organization: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!user) return notFoundResponse('User not found');

    // Access control: can view own profile, or org admin can view org members, or super admin
    if (
      ctx.userId !== user.id &&
      !isSuperAdmin(ctx) &&
      (!isOrgAdmin(ctx) || user.organization?.id !== ctx.organizationId)
    ) {
      return forbiddenResponse();
    }

    return successResponse(user);
  } catch (error) {
    console.error('Get user error:', error);
    return serverErrorResponse();
  }
}

const updateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.nativeEnum(UserRole).optional(),
  isActive: z.boolean().optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  try {
    const existing = await prisma.user.findUnique({ where: { id: params.id } });
    if (!existing) return notFoundResponse('User not found');

    // Only self or org admin or super admin
    const canEdit =
      ctx.userId === params.id ||
      isSuperAdmin(ctx) ||
      (isOrgAdmin(ctx) && existing.organizationId === ctx.organizationId);

    if (!canEdit) return forbiddenResponse();

    const body = await req.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const data = parsed.data;

    // Only org admin+ can change roles
    if (data.role && !isOrgAdmin(ctx)) {
      return forbiddenResponse('Insufficient permissions to change role');
    }

    // Prevent demoting super admin
    if (existing.role === UserRole.SUPER_ADMIN && data.role && data.role !== UserRole.SUPER_ADMIN) {
      return errorResponse('Cannot change super admin role');
    }

    const updated = await prisma.user.update({
      where: { id: params.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        avatarUrl: true,
        updatedAt: true,
      },
    });

    await logAudit('USER_UPDATED', 'User', {
      userId: ctx.userId,
      organizationId: ctx.organizationId || undefined,
      resourceId: params.id,
      oldValues: { name: existing.name, role: existing.role },
      newValues: data,
    });

    return successResponse(updated);
  } catch (error) {
    console.error('Update user error:', error);
    return serverErrorResponse();
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isOrgAdmin(ctx)) return forbiddenResponse();

  try {
    const existing = await prisma.user.findUnique({ where: { id: params.id } });
    if (!existing) return notFoundResponse('User not found');

    if (
      !isSuperAdmin(ctx) &&
      existing.organizationId !== ctx.organizationId
    ) {
      return forbiddenResponse();
    }

    if (existing.id === ctx.userId) {
      return errorResponse('Cannot delete your own account');
    }

    await prisma.user.update({
      where: { id: params.id },
      data: { isActive: false, organizationId: null },
    });

    await logAudit('USER_REMOVED', 'User', {
      userId: ctx.userId,
      organizationId: ctx.organizationId || undefined,
      resourceId: params.id,
    });

    return successResponse({ message: 'User removed successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    return serverErrorResponse();
  }
}
