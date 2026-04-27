import { NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';
import { requireUser } from '@/lib/auth/require-user';

// Explicitly mark this route as dynamic native resolving
export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        await requireUser();
        const { rows } = await pool.query(`SELECT id, name, classification FROM carriers WHERE is_active = true ORDER BY is_system ASC, sort_order ASC, name ASC`);
        return NextResponse.json<ApiSuccess<typeof rows>>({
            ok: true,
            data: rows
        });
    } catch (e: any) {
        const isAuthError = [401, 403].includes(e.status);
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { 
                code: isAuthError ? e.code : AppErrorCodes.INTERNAL_ERROR, 
                message: isAuthError ? e.message : 'An unexpected server error occurred' 
            } 
        }, { status: isAuthError ? e.status : 500 });
    }
}
