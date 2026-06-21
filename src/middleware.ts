import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const publicRoutes = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/accept-invitation'];
const apiPublicRoutes = ['/api/auth', '/api/webhooks'];

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Allow public API routes
  if (apiPublicRoutes.some((r) => pathname.startsWith(r))) {
    return NextResponse.next();
  }

  // Allow public pages
  if (publicRoutes.some((r) => pathname.startsWith(r))) {
    return NextResponse.next();
  }

  // Require auth for everything else
  if (!req.auth) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('callbackUrl', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|public/).*)'],
};
