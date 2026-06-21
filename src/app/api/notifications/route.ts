import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  successResponse,
  serverErrorResponse,
  paginatedResponse,
} from '@/lib/api-response';
import { requireAuth } from '@/lib/auth-helpers';
import { getPaginationParams } from '@/lib/utils';

export async function GET(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  const { searchParams } = req.nextUrl;
  const { page, pageSize, skip } = getPaginationParams(searchParams);
  const unreadOnly = searchParams.get('unread') === 'true';

  try {
    const where = {
      userId: ctx.userId,
      ...(unreadOnly && { isRead: false }),
    };

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: ctx.userId, isRead: false } }),
    ]);

    return successResponse({ notifications, total, unreadCount, page, pageSize });
  } catch (error) {
    console.error('Get notifications error:', error);
    return serverErrorResponse();
  }
}

export async function PATCH(req: NextRequest) {
  const ctx = await requireAuth(req);
  if (ctx instanceof Response) return ctx;

  try {
    const body = await req.json();
    const { ids, markAll } = body;

    if (markAll) {
      await prisma.notification.updateMany({
        where: { userId: ctx.userId, isRead: false },
        data: { isRead: true },
      });
    } else if (ids && Array.isArray(ids)) {
      await prisma.notification.updateMany({
        where: { userId: ctx.userId, id: { in: ids } },
        data: { isRead: true },
      });
    }

    return successResponse({ message: 'Notifications marked as read' });
  } catch (error) {
    console.error('Mark notifications error:', error);
    return serverErrorResponse();
  }
}
