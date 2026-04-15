import { NextRequest, NextResponse } from 'next/server';
import { getDbHelper } from '@/lib/db';
import { getServerSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
    try {
        const session = await getServerSession(req);
        if (!session || (session.role !== 'ADMIN' && session.role !== 'OPS')) {
            return NextResponse.json({ error: 'Unauthorized access' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const period = searchParams.get('period') || 'ALL_TIME';
        const dateBasis = searchParams.get('dateBasis') || 'LEAD_CREATED';
        const campaign = searchParams.get('campaign');
        const previousCarrier = searchParams.get('previousCarrier');

        // Note: For drilldown, they click on a specific campaign/carrier row.
        // So they pass the EXACT campaign and previousCarrier string for that row.
        
        let dateClause = '';
        if (period !== 'ALL_TIME') {
            let periodSql = '';
            if (period === 'DAY') periodSql = `CURRENT_DATE`;
            if (period === 'WEEK') periodSql = `date_trunc('week', CURRENT_DATE)`;
            if (period === 'MONTH') periodSql = `date_trunc('month', CURRENT_DATE)`;
            if (period === 'YEAR') periodSql = `date_trunc('year', CURRENT_DATE)`;

            if (dateBasis === 'APPLICATION_SUBMITTED') {
                dateClause = `AND EXISTS (SELECT 1 FROM applications a JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id AND a.created_at >= ${periodSql})`;
            } else if (dateBasis === 'POLICY_WRITTEN') {
                dateClause = `AND EXISTS (SELECT 1 FROM policies p JOIN applications a ON p.application_id = a.id JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id AND p.created_at >= ${periodSql})`;
            } else if (dateBasis === 'COMMISSION_SETTLED') {
                dateClause = `AND EXISTS (SELECT 1 FROM policy_commissions pc JOIN policies p ON pc.policy_id = p.id JOIN applications a ON p.application_id = a.id JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id AND COALESCE(pc.carrier_statement_date, pc.created_at::date) >= ${periodSql})`;
            } else {
                dateClause = `AND l.created_at >= ${periodSql}`;
            }
        }

        const values: any[] = [];
        let idx = 1;
        
        let targetClause = '';
        if (campaign) {
            targetClause += ` AND COALESCE(l.utm_campaign, 'Organic') = $${idx++} `;
            values.push(campaign);
        }
        if (previousCarrier) {
            targetClause += ` AND COALESCE((
                    SELECT a.existing_carrier_name 
                    FROM applications a 
                    JOIN clients c ON a.client_id = c.id 
                    WHERE c.source_lead_id = l.id 
                    ORDER BY a.created_at ASC LIMIT 1
                ), 'New / Unknown') = $${idx++} `;
            values.push(previousCarrier);
        }

        const query = `
            SELECT 
                l.id as lead_id,
                l.first_name,
                l.last_name,
                l.status as lead_status,
                l.created_at,
                (SELECT COUNT(p.id) FROM policies p JOIN applications a ON p.application_id = a.id JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id) as policies_sold,
                (SELECT SUM(p.annual_premium) FROM policies p JOIN applications a ON p.application_id = a.id JOIN clients c ON a.client_id = c.id WHERE c.source_lead_id = l.id) as written_premium
            FROM leads l
            WHERE 1=1 ${dateClause} ${targetClause}
            ORDER BY written_premium DESC NULLS LAST, l.created_at DESC
            LIMIT 50;
        `;

        const db = await getDbHelper();
        return await db.withTransaction(async (client) => {
            const { rows } = await client.query(query, values);
            return NextResponse.json({ ok: true, data: rows });
        });
    } catch (error: any) {
        console.error('[/api/admin/reporting/attribution/drilldown] Error:', error);
        return NextResponse.json({ ok: false, error: 'Failed' }, { status: 500 });
    }
}
