import { auth } from '@/auth';
import { UserRole } from '@prisma/client';
import { unauthorizedResponse, forbiddenResponse } from './api-response';
import { prisma } from './prisma';
import { NextRequest } from 'next/server';

export type AuthContext = {
  userId: string;
  role: UserRole;
  organizationId: string | null;
  email: string;
};

export async function requireAuth(req: NextRequest): Promise<AuthContext | Response> {
  const session = await auth();

  if (!session?.user?.id) {
    return unauthorizedResponse();
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, organizationId: true, email: true, isActive: true },
  });

  if (!user || !user.isActive) {
    return unauthorizedResponse('Account is inactive');
  }

  return {
    userId: user.id,
    role: user.role,
    organizationId: user.organizationId,
    email: user.email,
  };
}

export async function requireRole(
  req: NextRequest,
  roles: UserRole[]
): Promise<AuthContext | Response> {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  if (!roles.includes(ctx.role)) {
    return forbiddenResponse('Insufficient permissions');
  }

  return ctx;
}

export function isSuperAdmin(ctx: AuthContext) {
  return ctx.role === UserRole.SUPER_ADMIN;
}

export function isOrgAdmin(ctx: AuthContext) {
  return ctx.role === UserRole.ORG_ADMIN || ctx.role === UserRole.SUPER_ADMIN;
}

export function isManager(ctx: AuthContext) {
  return (
    ctx.role === UserRole.MANAGER ||
    ctx.role === UserRole.ORG_ADMIN ||
    ctx.role === UserRole.SUPER_ADMIN
  );
}

export async function logAudit(
  action: string,
  resource: string,
  options: {
    userId?: string;
    organizationId?: string;
    resourceId?: string;
    oldValues?: object;
    newValues?: object;
    ipAddress?: string;
  }
) {
  try {
    await prisma.auditLog.create({
      data: {
        action,
        resource,
        ...options,
      },
    });
  } catch (error) {
    console.error('Failed to create audit log:', error);
  }
}
