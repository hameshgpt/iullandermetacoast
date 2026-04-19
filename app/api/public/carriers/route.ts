import { NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';
import { requireUser } from '@/lib/auth/require-user';

// Explicitly mark this route as dynamic native resolving
export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        await requireUser();
        const { rows } = await pool.query(`SELECT id, name, agency_commission_rate, advanceable_months, default_agent_commission_rate FROM carriers WHERE is_active = true ORDER BY name ASC`);
        return NextResponse.json<ApiSuccess<typeof rows>>({
            ok: true,
            data: rows
        });
    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: AppErrorCodes.INTERNAL_ERROR, message: 'Failed resolving carriers structurally' } 
        }, { status: 500 });
    }
}
