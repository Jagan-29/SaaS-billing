import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse, serverErrorResponse } from '@/lib/api-response';
import { sendWelcomeEmail } from '@/lib/email';

const schema = z.object({ token: z.string().min(1) });

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) return errorResponse('Invalid token', 400);

    const { token } = parsed.data;
    const user = await prisma.user.findUnique({ where: { verifyToken: token } });

    if (!user) return errorResponse('Invalid verification token', 400);
    if (user.emailVerified) return successResponse({ message: 'Email already verified.' });

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date(), verifyToken: null },
    });

    sendWelcomeEmail(user.email, user.name).catch(console.error);

    return successResponse({ message: 'Email verified successfully.' });
  } catch (error) {
    console.error('Verify email error:', error);
    return serverErrorResponse();
  }
}
