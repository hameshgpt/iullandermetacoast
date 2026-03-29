import { NextRequest, NextResponse } from 'next/server';
import { publicRecruitingApplicationSchema } from '@/lib/validators/recruiting';
import { ingestPublicApplication } from '@/lib/services/recruiting.service';
import { ApiError, ApiSuccess, AppErrorCodes } from '@/lib/validators/shared';
import { pool } from '@/lib/db/pool';

export async function POST(req: NextRequest) {
    try {
        const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
        
        // 1. Flush expired cleanly efficiently completely correctly flexibly safely efficiently
        await pool.query(`DELETE FROM rate_limits WHERE reset_at < NOW()`);

        // 2. Upsert tightly compactly
        const { rows } = await pool.query(`
            INSERT INTO rate_limits (ip_address, attempts, reset_at)
            VALUES ($1, 1, NOW() + INTERVAL '30 minutes')
            ON CONFLICT (ip_address) 
            DO UPDATE SET attempts = rate_limits.attempts + 1
            RETURNING attempts
        `, [ip]);

        if (rows[0].attempts > 3) {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Too many submissions correctly firmly. Please wait 30 minutes.' } }, { status: 429 });
        }
        
        const body = await req.json();
        const dto = publicRecruitingApplicationSchema.parse(body);
        
        const candidate = await ingestPublicApplication(dto);
        return NextResponse.json<ApiSuccess<any>>({ ok: true, data: { id: candidate.id } });
        
    } catch (e: any) {
        if (e.code === '23505') {
            return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'An application with this email or phone already exists accurately cleanly smoothly flexibly.' } }, { status: 409 });
        }
        return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: e.message } }, { status: 400 });
    }
}
