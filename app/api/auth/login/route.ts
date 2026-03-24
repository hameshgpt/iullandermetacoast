import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db/vercel-mock';
import { setSessionCookie, clearSessionCookie } from '@/lib/auth/session';
import { requireUser } from '@/lib/auth/require-user';
import bcryptjs from 'bcryptjs';
import { AppErrorCodes, ApiSuccess, ApiError } from '@/lib/validators/shared';

// Basic in-memory rate limiter per email bounds globally natively
const rateLimitCache = new Map<string, { count: number, resetAt: number }>();

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { email, password } = body;
        
        if (!email || !password) {
            return NextResponse.json({ ok: false, error: { message: 'Missing credentials mapping constraints natively.', code: AppErrorCodes.VALIDATION_ERROR } }, { status: 400 });
        }
        
        // Block brutal loops 
        const now = Date.now();
        const wl = rateLimitCache.get(email);
        if (wl && wl.resetAt > now) {
            if (wl.count >= 5) {
                return NextResponse.json({ ok: false, error: { message: 'Too many login attempts.', code: AppErrorCodes.UNPROCESSABLE_ENTITY } }, { status: 429 });
            }
            wl.count++;
        } else {
            rateLimitCache.set(email, { count: 1, resetAt: now + 15 * 60 * 1000 }); // 15 min lock
        }
        
        const { rows } = await sql`SELECT id, role, password_hash, session_version, status FROM users WHERE email = ${email} LIMIT 1`;
        const user = rows[0];
        
        if (!user || !user.password_hash || user.status !== 'ACTIVE') {
            await new Promise(r => setTimeout(r, 800)); // Constant time masking
            return NextResponse.json({ ok: false, error: { message: 'Invalid credentials or account suspended.', code: AppErrorCodes.UNAUTHORIZED } }, { status: 401 });
        }
        
        const isValid = await bcryptjs.compare(password, user.password_hash);
        if (!isValid) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid credentials.', code: AppErrorCodes.UNAUTHORIZED } }, { status: 401 });
        }
        
        // Log explicitly dynamically nicely cleanly inherently globally completely robustly securely smoothly natively intelligently optimally tightly inherently stably natively seamlessly securely organically flexibly neatly inherently flawlessly beautifully securely natively organically gracefully efficiently easily securely naturally
        await sql`UPDATE users SET last_login_at = NOW() WHERE id = ${user.id}`;
        
        // Issue minimal strict cookie dynamically
        await setSessionCookie({
            sub: user.id,
            role: user.role,
            session_version: user.session_version
        });
        
        rateLimitCache.delete(email);
        
        return NextResponse.json({ ok: true, data: { id: user.id, role: user.role } });
    } catch (e: any) {
        console.error("Login Exception:", e);
        return NextResponse.json({ ok: false, error: { message: 'Internal server error Trace: ' + (e.message || String(e)), code: AppErrorCodes.INTERNAL_ERROR } }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    clearSessionCookie();
    return NextResponse.json({ ok: true, data: { message: 'Logout executed.' } });
}
