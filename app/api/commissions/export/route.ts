import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { requireCapability } from '@/lib/auth/require-role';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

// GET: Export commissions as CSV
export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        requireCapability(user, ['ADMIN', 'OPS']);

        const { searchParams } = new URL(req.url);
        const status = searchParams.get('status') || undefined;
        const compStatus = searchParams.get('compStatus') || undefined;
        const source = searchParams.get('source') || undefined;

        const conditions = [`(pc.is_test_data IS NULL OR pc.is_test_data = false)`];
        const values: any[] = [];
        let idx = 1;

        // Non-admin users see only their org
        if (user.role !== 'ADMIN') {
            conditions.push(`pc.organization_id = $${idx++}`);
            values.push(user.organization_id);
        }

        if (status) {
            conditions.push(`pc.commission_status = $${idx++}`);
            values.push(status);
        }
        if (compStatus) {
            conditions.push(`pc.comp_status = $${idx++}`);
            values.push(compStatus);
        }
        if (source) {
            conditions.push(`pc.commission_source = $${idx++}`);
            values.push(source);
        }

        const { rows } = await pool.query(
            `SELECT 
                p.policy_number,
                c.first_name as client_first_name,
                c.last_name as client_last_name,
                ua.first_name as agent_first_name,
                ua.last_name as agent_last_name,
                car.name as carrier_name,
                pc.estimated_annual_premium,
                pc.agent_commission_amount,
                pc.paid_commission,
                pc.commission_status,
                pc.comp_status,
                pc.review_reason,
                pc.commission_source,
                pc.agent_payout_class,
                pc.carrier_statement_date,
                pc.payment_notes,
                pc.created_at,
                pc.updated_at
             FROM policy_commissions pc
             LEFT JOIN policies p ON pc.policy_id = p.id
             LEFT JOIN clients c ON p.client_id = c.id
             LEFT JOIN users ua ON pc.agent_id = ua.id
             LEFT JOIN applications a ON p.application_id = a.id
             LEFT JOIN carriers car ON a.carrier_id = car.id
             WHERE ${conditions.join(' AND ')}
             ORDER BY pc.created_at DESC`,
            values
        );

        // Build CSV
        const headers = [
            'Policy Number', 'Client First Name', 'Client Last Name',
            'Agent First Name', 'Agent Last Name', 'Carrier',
            'Annual Premium', 'Agent Commission', 'Paid Commission',
            'Commission Status', 'Comp Status', 'Review Reason',
            'Commission Source', 'Payout Class', 'Statement Date',
            'Payment Notes', 'Created At', 'Updated At'
        ];

        const csvRows = [headers.join(',')];
        for (const row of rows) {
            csvRows.push([
                escapeCSV(row.policy_number),
                escapeCSV(row.client_first_name),
                escapeCSV(row.client_last_name),
                escapeCSV(row.agent_first_name),
                escapeCSV(row.agent_last_name),
                escapeCSV(row.carrier_name),
                row.estimated_annual_premium || '',
                row.agent_commission_amount || '',
                row.paid_commission || '',
                escapeCSV(row.commission_status),
                escapeCSV(row.comp_status),
                escapeCSV(row.review_reason),
                escapeCSV(row.commission_source),
                escapeCSV(row.agent_payout_class),
                row.carrier_statement_date || '',
                escapeCSV(row.payment_notes),
                row.created_at ? new Date(row.created_at).toISOString() : '',
                row.updated_at ? new Date(row.updated_at).toISOString() : ''
            ].join(','));
        }

        const csv = csvRows.join('\n');
        const filename = `commissions_export_${new Date().toISOString().split('T')[0]}.csv`;

        return new NextResponse(csv, {
            status: 200,
            headers: {
                'Content-Type': 'text/csv',
                'Content-Disposition': `attachment; filename="${filename}"`
            }
        });

    } catch (e: any) {
        return NextResponse.json({
            ok: false,
            error: { code: 'INTERNAL_ERROR', message: e.message || 'Export failed' }
        }, { status: e.status || 500 });
    }
}

function escapeCSV(val: string | null | undefined): string {
    if (!val) return '';
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
}
