import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        // Allow ADMIN and OPS to view the master grid, and potentially agency owners for their read-only view context?
        // Wait, the user said agency owners just see their agency schedule. Master Admin needs this for bulk apply.
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const res = await pool.query(`
            SELECT 
                f.id,
                f.carrier_name,
                c.id as carrier_id,
                f.carrier_product_name,
                f.coverage_family,
                f.ffl_contract_level,
                f.payout_percent,
                f.effective_start_date,
                f.source_label,
                f.is_active
            FROM ffl_comp_grid f
            LEFT JOIN carriers c ON c.name = f.carrier_name
            WHERE f.is_active = true
            ORDER BY f.ffl_contract_level DESC, f.carrier_name ASC, f.carrier_product_name ASC
        `);

        return NextResponse.json({ ok: true, grid: res.rows });
    } catch (e: any) {
        console.error('GET FFL Comp Grid error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
