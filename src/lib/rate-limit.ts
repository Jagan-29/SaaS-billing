import { NextRequest } from 'next/server';
import { errorResponse } from './api-response';

const rateMap = new Map<string, { count: number; resetAt: number }>();

const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX) || 100;

export function rateLimit(req: NextRequest, max = MAX_REQUESTS, windowMs = WINDOW_MS) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip') ||
    'unknown';

  const now = Date.now();
  const key = `${ip}:${req.nextUrl.pathname}`;

  const record = rateMap.get(key);

  if (!record || now > record.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  record.count++;

  if (record.count > max) {
    const retryAfter = Math.ceil((record.resetAt - now) / 1000);
    return errorResponse(`Too many requests. Retry after ${retryAfter} seconds.`, 429);
  }

  return null;
}

// Clean up old records periodically. `unref()` ensures this timer never
// keeps the Node process (or a test runner) alive on its own.
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateMap.entries()) {
    if (now > record.resetAt) {
      rateMap.delete(key);
    }
  }
}, 60_000);

if (typeof cleanupInterval.unref === 'function') {
  cleanupInterval.unref();
}
