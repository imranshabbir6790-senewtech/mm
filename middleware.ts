import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Redirect immediately on the edge, before any HTML is streamed, to avoid flash
export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === '/') {
    // Supabase sets 'sb-access-token' and 'sb-refresh-token' cookies for authenticated users
    const hasSupabaseCookie = req.cookies.has('sb-access-token');
    const hasClientHint = req.cookies.get('mm-has-session')?.value === '1';

    if (hasSupabaseCookie || hasClientHint) {
      // User is authenticated, redirect to dashboard
      const url = req.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
    // User is not authenticated, show welcome screen (no redirect needed)
  }

  return NextResponse.next();
}

// Only run on root path
export const config = {
  matcher: '/',
};
