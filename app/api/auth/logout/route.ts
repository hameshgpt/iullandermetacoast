import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/auth/session';

export async function POST() {
    clearSessionCookie();
    return NextResponse.json({ ok: true });
}

export async function GET(req: Request) {
    clearSessionCookie();
    const url = new URL('/auth', req.url);
    return NextResponse.redirect(url);
}
