import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { PayoutOpsService } from '@/lib/services/payout-ops.service';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const res = await pool.query(`
            SELECT r.*, 
                   COALESCE(pu.first_name || ' ' || pu.last_name, org.name) as payee_name,
                   d.payment_method, d.reference_number
            FROM cash_reconciliation_entries r
            LEFT JOIN payout_batch_items pbi ON r.payout_batch_item_id = pbi.id
            LEFT JOIN users pu ON pbi.payee_user_id = pu.id
            LEFT JOIN organizations org ON pbi.payee_organization_id = org.id
            LEFT JOIN disbursements d ON r.disbursement_id = d.id
            ORDER BY r.created_at DESC
        `);

        return NextResponse.json({ ok: true, data: { entries: res.rows } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const user = await requireUser();
        if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
        }

        const body = await req.json();
        const data = await PayoutOpsService.createReconciliationEntry({
            organization_id: body.organization_id || null,
            payout_batch_item_id: body.payout_batch_item_id || null,
            disbursement_id: body.disbursement_id || null,
            reconciliation_type: body.reconciliation_type,
            expected_amount: body.expected_amount,
            actual_amount: body.actual_amount,
            variance_amount: body.variance_amount,
            note: body.note,
            created_by_user_id: user.id
        });

        return NextResponse.json({ ok: true, data });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
