import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { withDbSessionContext } from '@/lib/db/with-db-session';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


export async function PATCH(req: NextRequest) {
    try {
        const user = await requireUser();
        
        const data = await withDbSessionContext(user, async (client) => {
            // Unconditionally mark all unread notifications read for simplicity (v1 specification)
            await client.query(`
                UPDATE system_notifications
                SET is_read = true, read = true
                WHERE user_id = $1 AND is_read = false
            `, [user.id]);
            
            return { readAcknowledge: true };
        });

        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
        return NextResponse.json<ApiError>({ 
            ok: false, 
            error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } 
        }, { status: e.status || 500 });
    }
}