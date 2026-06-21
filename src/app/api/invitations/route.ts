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
import { requireAuth, isOrgAdmin, logAudit } from '@/lib/auth-helpers';
import { generateToken } from '@/lib/utils';
import { sendInvitationEmail } from '@/lib/email';
import { UserRole } from '@prisma/client';

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.nativeEnum(UserRole).optional().default(UserRole.EMPLOYEE),
});

export async function POST(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isOrgAdmin(ctx)) return forbiddenResponse();
  if (!ctx.organizationId) return errorResponse('No organization');

  try {
    const body = await req.json();
    const parsed = inviteSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const { email, role } = parsed.data;

    // Check user already in org
    const existingUser = await prisma.user.findFirst({
      where: { email, organizationId: ctx.organizationId },
    });
    if (existingUser) return errorResponse('User already in organization', 409);

    // Check pending invitation
    const existingInvite = await prisma.invitation.findFirst({
      where: {
        organizationId: ctx.organizationId,
        email,
        status: 'PENDING',
      },
    });
    if (existingInvite) return errorResponse('Invitation already sent to this email', 409);

    const token = generateToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const inviter = await prisma.user.findUnique({ where: { id: ctx.userId } });
    const org = await prisma.organization.findUnique({ where: { id: ctx.organizationId } });

    const invitation = await prisma.invitation.create({
      data: {
        organizationId: ctx.organizationId,
        email,
        role,
        token,
        invitedById: ctx.userId,
        expiresAt,
      },
    });

    await sendInvitationEmail(
      email,
      inviter?.name || 'Someone',
      org?.name || 'an organization',
      role,
      token
    );

    await logAudit('USER_INVITED', 'Invitation', {
      userId: ctx.userId,
      organizationId: ctx.organizationId,
      resourceId: invitation.id,
      newValues: { email, role },
    });

    return successResponse({ message: 'Invitation sent', invitationId: invitation.id }, 201);
  } catch (error) {
    console.error('Invite error:', error);
    return serverErrorResponse();
  }
}

export async function GET(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;
  if (!isOrgAdmin(ctx)) return forbiddenResponse();

  try {
    const invitations = await prisma.invitation.findMany({
      where: { organizationId: ctx.organizationId! },
      orderBy: { createdAt: 'desc' },
      include: { invitedBy: { select: { id: true, name: true, email: true } } },
    });
    return successResponse(invitations);
  } catch (error) {
    console.error('Get invitations error:', error);
    return serverErrorResponse();
  }
}
