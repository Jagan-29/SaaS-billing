import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/api-response';

const schema = z.object({
  token: z.string().min(1),
  name: z.string().min(2).max(100),
  password: z.string().min(8),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const { token, name, password } = parsed.data;

    const invitation = await prisma.invitation.findUnique({ where: { token } });
    if (!invitation) return errorResponse('Invalid invitation token', 400);
    if (invitation.status !== 'PENDING') return errorResponse('Invitation already used', 400);
    if (invitation.expiresAt < new Date()) return errorResponse('Invitation has expired', 400);

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const existingUser = await tx.user.findUnique({ where: { email: invitation.email } });

      if (existingUser) {
        await tx.user.update({
          where: { id: existingUser.id },
          data: {
            organizationId: invitation.organizationId,
            role: invitation.role,
            isActive: true,
          },
        });
      } else {
        await tx.user.create({
          data: {
            email: invitation.email,
            name,
            passwordHash,
            role: invitation.role,
            organizationId: invitation.organizationId,
            emailVerified: new Date(),
            isActive: true,
          },
        });
      }

      await tx.invitation.update({
        where: { id: invitation.id },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      });
    });

    return successResponse({ message: 'Invitation accepted. You can now log in.' });
  } catch (error) {
    console.error('Accept invitation error:', error);
    return serverErrorResponse();
  }
}
