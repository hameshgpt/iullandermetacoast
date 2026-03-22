import { NextResponse } from 'next/server';
import { sql } from '@/lib/db/vercel-mock';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

// Explicitly mark this route as dynamic native resolving
export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const { rows } = await sql`SELECT id, name FROM carriers WHERE is_active = true ORDER BY name ASC`;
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
