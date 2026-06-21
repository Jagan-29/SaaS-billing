import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/api-response';
import { generateToken, generateSlug } from '@/lib/utils';
import { sendEmailVerification, sendWelcomeEmail } from '@/lib/email';
import { rateLimit } from '@/lib/rate-limit';
import { UserRole } from '@prisma/client';

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    'Password must contain uppercase, lowercase, and number'
  ),
  organizationName: z.string().min(2).max(100),
});

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, 5, 60_000);
  if (limited) return limited;

  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Validation failed', 400, parsed.error.flatten().fieldErrors);
    }

    const { name, email, password, organizationName } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return errorResponse('An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const verifyToken = generateToken();
    const verifyExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const slug = generateSlug(organizationName);

    // Check if org slug exists
    let finalSlug = slug;
    const slugExists = await prisma.organization.findUnique({ where: { slug } });
    if (slugExists) {
      finalSlug = `${slug}-${Date.now()}`;
    }

    // Create org and user in transaction
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const org = await tx.organization.create({
        data: {
          name: organizationName,
          slug: finalSlug,
        },
      });

      // Assign free plan
      const freePlan = await tx.plan.findUnique({ where: { type: 'FREE' } });
      if (freePlan) {
        await tx.subscription.create({
          data: {
            organizationId: org.id,
            planId: freePlan.id,
            status: 'ACTIVE',
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          },
        });
      }

      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: UserRole.ORG_ADMIN,
          organizationId: org.id,
          verifyToken,
        },
      });

      return { user, org };
    });

    // Send verification email (non-blocking)
    sendEmailVerification(email, name, verifyToken).catch(console.error);

    return successResponse(
      {
        message: 'Account created. Please check your email to verify your address.',
        userId: result.user.id,
      },
      201
    );
  } catch (error) {
    console.error('Register error:', error);
    return serverErrorResponse();
  }
}
