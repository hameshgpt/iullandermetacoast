import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Middleware that injects the request pathname as a header
 * so that server-component layouts can read the current path
 * for role-based route gating.
 */
export function middleware(request: NextRequest) {
    const response = NextResponse.next();
    response.headers.set('x-pathname', request.nextUrl.pathname);
    return response;
}

// Run middleware on all authenticated routes under /admin/*
export const config = {
    matcher: ['/admin/:path*'],
};
