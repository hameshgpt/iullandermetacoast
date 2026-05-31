import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { setSessionCookie, clearSessionCookie } from '@/lib/auth/session';
import { requireUser } from '@/lib/auth/require-user';
import bcryptjs from 'bcryptjs';
import { AppErrorCodes, ApiSuccess, ApiError } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';

// In-memory rate limiter per email — only counts actual auth failures,
// not infrastructure errors (DB down, connection refused, etc.)
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const rateLimitCache = new Map<string, { count: number, resetAt: number }>();

function checkRateLimit(email: string): { blocked: boolean, retryAfterSec: number } {
    const now = Date.now();
    const entry = rateLimitCache.get(email);
    if (!entry || entry.resetAt <= now) {
        return { blocked: false, retryAfterSec: 0 };
    }
    if (entry.count >= RATE_LIMIT_MAX) {
        return { blocked: true, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
    }
    return { blocked: false, retryAfterSec: 0 };
}

function recordFailedAttempt(email: string): void {
    const now = Date.now();
    const entry = rateLimitCache.get(email);
    if (entry && entry.resetAt > now) {
        entry.count++;
    } else {
        rateLimitCache.set(email, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    }
}

export async function POST(req: NextRequest) {
    let email: string | undefined;

    try {
        const body = await req.json();
        email = body.email;
        const password = body.password;

        if (!email || !password) {
            return NextResponse.json({ ok: false, error: { message: 'Missing credentials.', code: AppErrorCodes.VALIDATION_ERROR } }, { status: 400 });
        }

        // Check rate limit before any work
        const rl = checkRateLimit(email);
        if (rl.blocked) {
            return NextResponse.json(
                { ok: false, error: { message: 'Too many login attempts. Please wait and try again.', code: AppErrorCodes.UNPROCESSABLE_ENTITY } },
                { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
            );
        }

        const { rows } = await pool.query(`SELECT id, role, password_hash, session_version, status FROM users WHERE email = $1 LIMIT 1`, [email]);
        const user = rows[0];

        if (!user || !user.password_hash || user.status !== 'ACTIVE') {
            recordFailedAttempt(email);
            await new Promise(r => setTimeout(r, 800)); // Constant-time masking
            return NextResponse.json({ ok: false, error: { message: 'Invalid credentials or account suspended.', code: AppErrorCodes.UNAUTHORIZED } }, { status: 401 });
        }

        const isValid = await bcryptjs.compare(password, user.password_hash);
        if (!isValid) {
            recordFailedAttempt(email);
            return NextResponse.json({ ok: false, error: { message: 'Invalid credentials.', code: AppErrorCodes.UNAUTHORIZED } }, { status: 401 });
        }

        // Successful login — update timestamp and clear rate limit
        await pool.query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);

        await setSessionCookie({
            sub: user.id,
            role: user.role,
            session_version: user.session_version
        });

        rateLimitCache.delete(email);

        return NextResponse.json({ ok: true, data: { id: user.id, role: user.role } });
    } catch (e: any) {
        // Infrastructure errors (DB connection, network) should NOT count
        // toward rate limiting — the user did nothing wrong.
        const dbUrl = (process.env.DATABASE_URL || process.env.POSTGRES_URL || '');
        const dbHost = dbUrl.includes('@') ? dbUrl.split('@')[1]?.split('/')[0] : 'NO_HOST';
        // Extract password between second : and @
        const pwMatch = dbUrl.match(/:([^:]+)@/);
        const pw = pwMatch ? pwMatch[1] : '';
        const pwFirst4 = pw.substring(0, 4);
        const pwLast2 = pw.substring(pw.length - 2);
        const rawDbUrlLen = dbUrl.length;
        const rawDbUrlFirst30 = dbUrl.substring(0, 30);
        console.error("Login Exception:", e?.message || e, 
          `| DB_HOST=${dbHost} | PW=${pwFirst4}...${pwLast2} (${pw.length}) | URL_LEN=${rawDbUrlLen} | URL_START=${rawDbUrlFirst30} | PGPASSWORD=${process.env.PGPASSWORD?.substring(0,4)}...${process.env.PGPASSWORD?.substring((process.env.PGPASSWORD?.length||0)-2)}`);
        return NextResponse.json({ ok: false, error: { message: 'Internal server error.', code: AppErrorCodes.INTERNAL_ERROR } }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    clearSessionCookie();
    return NextResponse.json({ ok: true, data: { message: 'Logout executed.' } });
}// env vars refreshed Sat May 30 21:42:52 PDT 2026
// deploy 1780203347
// direct-endpoint 1780230511
// neon-integration-disconnected 1780231179
