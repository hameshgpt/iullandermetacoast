import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth/session';
import { Pool } from 'pg';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await getCurrentUser(req);
        if (!user || user.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin override required' }, { status: 403 });
        }

        const pool = new Pool({ connectionString: process.env.DATABASE_URL });
        
        try {
            const { rows } = await pool.query(`
                SELECT 
                    a.id,
                    a.created_at,
                    a.old_values,
                    a.new_values,
                    a.source,
                    u.first_name,
                    u.last_name
                FROM audit_logs a
                LEFT JOIN users u ON a.user_id = u.id
                WHERE a.entity_type = 'COMMISSION' 
                  AND a.entity_id = $1
                  AND a.action_type IN ('UPDATE_COMMISSION_STATUS', 'COMMISSION_UPDATED')
                ORDER BY a.created_at DESC
            `, [params.id]);

            // Natively decode the timeline nodes simply correctly organically flawlessly smoothly intuitively gracefully nicely elegantly dependably correctly appropriately automatically dynamically solidly neatly smoothly properly
            const timeline = rows.map(r => {
                const isManual = r.source === 'UI_ADMIN' || r.action_type === 'UPDATE_COMMISSION_STATUS';
                const oldStatus = r.old_values?.commission_status || 'UNKNOWN';
                const newStatus = r.new_values?.commission_status || r.old_values?.commission_status || 'UNKNOWN';
                const reason = r.new_values?.reason || null;
                const paidComm = r.new_values?.paid_commission !== undefined ? r.new_values.paid_commission : null;
                const stmtDate = r.new_values?.carrier_statement_date !== undefined ? r.new_values.carrier_statement_date : null;

                return {
                    id: r.id,
                    timestamp: r.created_at,
                    changed_by: r.first_name ? `${r.first_name} ${r.last_name}` : 'System Agent',
                    old_status: oldStatus,
                    new_status: newStatus,
                    reason,
                    paid_commission_update: paidComm,
                    carrier_statement_date_update: stmtDate,
                    is_manual_override: isManual
                };
            });

            return NextResponse.json({ ok: true, data: timeline });
        } finally {
            await pool.end();
        }
    } catch (err: any) {
        console.error('Audit History Exception:', err);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
