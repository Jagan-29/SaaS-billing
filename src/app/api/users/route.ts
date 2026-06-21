import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  successResponse,
  errorResponse,
  serverErrorResponse,
  paginatedResponse,
  forbiddenResponse,
} from '@/lib/api-response';
import { requireAuth, isOrgAdmin, isSuperAdmin, logAudit } from '@/lib/auth-helpers';
import { getPaginationParams, getSearchParam } from '@/lib/utils';
import { UserRole } from '@prisma/client';

export async function GET(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  const { searchParams } = req.nextUrl;
  const { page, pageSize, skip } = getPaginationParams(searchParams);
  const search = getSearchParam(searchParams, 'search');
  const role = getSearchParam(searchParams, 'role') as UserRole | undefined;
  const orgId = getSearchParam(searchParams, 'organizationId');

  // Super admin can query all users; others only their org
  const organizationId = isSuperAdmin(ctx)
    ? orgId || undefined
    : ctx.organizationId || undefined;

  const where = {
    ...(organizationId && { organizationId }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { email: { contains: search, mode: 'insensitive' as const } },
      ],
    }),
    ...(role && { role }),
  };

  try {
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          emailVerified: true,
          lastLoginAt: true,
          createdAt: true,
          organization: { select: { id: true, name: true, slug: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return paginatedResponse(users, total, page, pageSize);
  } catch (error) {
    console.error('Get users error:', error);
    return serverErrorResponse();
  }
}

const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.nativeEnum(UserRole).optional(),
  organizationId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isOrgAdmin(ctx)) return forbiddenResponse();

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const { name, email, password, role, organizationId } = parsed.data;

    // Non-super admins can only create in their own org
    const targetOrgId = isSuperAdmin(ctx) ? organizationId || ctx.organizationId : ctx.organizationId;

    if (!targetOrgId) return errorResponse('Organization required', 400);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return errorResponse('User with this email already exists', 409);

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: role || UserRole.EMPLOYEE,
        organizationId: targetOrgId,
        emailVerified: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await logAudit('USER_CREATED', 'User', {
      userId: ctx.userId,
      organizationId: targetOrgId,
      resourceId: user.id,
      newValues: { name, email, role: user.role },
    });

    return successResponse(user, 201);
  } catch (error) {
    console.error('Create user error:', error);
    return serverErrorResponse();
  }
}
