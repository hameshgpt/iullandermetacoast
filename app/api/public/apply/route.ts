import { NextRequest, NextResponse } from 'next/server';
import { publicRecruitingApplicationSchema } from '@/lib/validators/recruiting';
import { ingestPublicApplication } from '@/lib/services/recruiting.service';
import { ApiError, ApiSuccess, AppErrorCodes } from '@/lib/validators/shared';
import { pool } from '@/lib/db/pool';

export async function POST(req: NextRequest) {
    try {
        // Trust Note: IP extraction relies on x-forwarded-for which can be spoofed by external proxies.
        // This is explicitly treated as a best-effort defense for organic rate limiting, not a strict cryptographic boundary.
        const rawIp = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for');
        const ip = rawIp ? rawIp.split(',')[0].trim() : '127.0.0.1';
        
        // 1. Upsert tightly compactly, decoupling performance load from sweep logic
        const { rows } = await pool.query(`
            INSERT INTO rate_limits (ip_address, attempts, reset_at)
            VALUES ($1, 1, NOW() + INTERVAL '30 minutes')
            ON CONFLICT (ip_address) 
            DO UPDATE SET 
                attempts = CASE WHEN rate_limits.reset_at < NOW() THEN 1 ELSE rate_limits.attempts + 1 END,
                reset_at = CASE WHEN rate_limits.reset_at < NOW() THEN NOW() + INTERVAL '30 minutes' ELSE rate_limits.reset_at END
            RETURNING attempts
        `, [ip]);

        if (rows[0].attempts > 3) {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Too many submissions. Please wait 30 minutes.' } }, { status: 429 });
        }
        
        const body = await req.json();
        const dto = publicRecruitingApplicationSchema.parse(body);
        
        const candidate = await ingestPublicApplication(dto);

        // Server-Side CAPI: Securely process conversion without exposing public proxy endpoint
        // Reliability Note: Current fire-and-forget fetch is not guaranteed delivery. Consider await with timeout or queue later.
        const pixelId = process.env.META_PIXEL_ID;
        const accessToken = process.env.META_ACCESS_TOKEN;
        if (pixelId && accessToken) {
            fetch(`https://graph.facebook.com/v18.0/${pixelId}/events?access_token=${accessToken}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    data: [{
                        event_name: 'Lead',
                        event_time: Math.floor(Date.now() / 1000),
                        action_source: 'website',
                        event_source_url: 'https://metacoastfinancial.com/apply',
                    }],
                }),
            }).catch(e => console.error('Silent CAPI failure:', e.message));
        }

        return NextResponse.json<ApiSuccess<any>>({ ok: true, data: { id: candidate.id } });
    } catch (e: any) {
        if (e.code === '23505') {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'An application with this email or phone has already been submitted.' } }, { status: 409 });
        }
        
        // Zod validation errors
        if (e.name === 'ZodError') {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Validation failed. Please ensure all required fields are correctly formatted.' } }, { status: 400 });
        }
        
        console.error('[/api/public/apply] Route Error:', e.message || e);
        return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.INTERNAL_ERROR, message: 'Internal system error processing application.' } }, { status: 500 });
    }
}
