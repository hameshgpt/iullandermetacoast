import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { uuidParamSchema } from '@/lib/validators/shared';
import { updateNoteSchema } from '@/lib/validators/notes';
import { updateNoteService } from '@/lib/services/notes.service';
import { ApiSuccess, ApiError, AppErrorCodes } from '@/lib/validators/shared';

export const dynamic = 'force-dynamic';


// For brevity mapping the exact structure of [id] patch routines consistently
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        requireCapability(user, ['AGENT', 'MANAGER', 'ADMIN']);

        const idParse = uuidParamSchema.safeParse(params);
        if (!idParse.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid ID' } }, { status: 400 }); }

        if (user.membership_role === 'ORG_AGENT' && user.role !== 'ADMIN' && user.role !== 'OPS') {
            const { pool } = await import('@/lib/db/pool');
            const { rows } = await pool.query('SELECT author_id FROM notes WHERE id = $1', [idParse.data.id]);
            if (!rows.length || rows[0].author_id !== user.id) {
                return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.FORBIDDEN, message: 'You do not own this note.' } }, { status: 403 });
            }
        }

        const body = await req.json();
        const parseResult = updateNoteSchema.safeParse(body);
        
        if (!parseResult.success) { return NextResponse.json<ApiError>({ ok: false, error: { code: AppErrorCodes.VALIDATION_ERROR, message: 'Invalid payload', details: parseResult.error.flatten() } }, { status: 400 }); }

        const data = await updateNoteService(user, idParse.data.id, parseResult.data);
        return NextResponse.json<ApiSuccess<typeof data>>({ ok: true, data }, { status: 200 });

    } catch (e: any) {
         return NextResponse.json<ApiError>({ ok: false, error: { code: e.code || AppErrorCodes.INTERNAL_ERROR, message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: e.status || 500 });
    }
}