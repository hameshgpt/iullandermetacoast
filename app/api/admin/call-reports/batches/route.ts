import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { DialerCallSessionReconstructionService } from '@/lib/services/dialer-call-session-reconstruction.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const { rows } = await pool.query(`
            SELECT cib.id, cib.source_system, cib.original_filename, cib.imported_at,
                   cib.row_count, cib.status,
                   u.first_name || ' ' || u.last_name as uploaded_by,
                   COUNT(cf.id) FILTER (WHERE cf.is_unique_caller = true)::int as unique_callers,
                   COUNT(cf.id) FILTER (WHERE cf.is_qualified_call = true)::int as qualified_calls,
                   COUNT(cf.id) FILTER (WHERE cf.needs_review = true)::int as review_calls
            FROM call_import_batches cib
            LEFT JOIN users u ON u.id = cib.uploaded_by_user_id
            LEFT JOIN call_facts cf ON cf.import_batch_id = cib.id
            GROUP BY cib.id, u.first_name, u.last_name
            ORDER BY cib.imported_at DESC
        `);

        return NextResponse.json({ ok: true, data: rows });
    } catch (e: any) {
        console.error('Call Report Batches GET error:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const batchId = searchParams.get('id');

        if (!batchId) {
            return NextResponse.json({ ok: false, error: 'Batch ID (id) is required' }, { status: 400 });
        }

        await DialerCallSessionReconstructionService.rollbackImport(batchId);

        return NextResponse.json({ ok: true, message: 'Batch successfully rolled back and all associated data deleted.' });
    } catch (e: any) {
        console.error('Call Report Batches DELETE error:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
