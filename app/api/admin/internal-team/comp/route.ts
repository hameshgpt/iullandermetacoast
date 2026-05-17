import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const targetUserId = searchParams.get('userId');

        const { rows: masterOrg } = await pool.query(`SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1`);
        if (!masterOrg[0]) throw new Error("Master Agency not found");
        const masterId = masterOrg[0].id;

        // Fetch house contracts
        const { rows: contracts } = await pool.query(`
            SELECT c.*, carr.name as carrier_name
            FROM organization_contracts c
            LEFT JOIN carriers carr ON carr.id = c.carrier_id
            WHERE c.organization_id = $1 AND c.is_active = true
        `, [masterId]);

        // Fetch team
        const { rows: team } = await pool.query(`
            SELECT u.id, u.first_name, u.last_name, om.membership_role
            FROM users u
            JOIN organization_memberships om ON u.id = om.user_id
            WHERE om.organization_id = $1 AND om.is_active = true
            AND om.membership_role IN ('ORG_MANAGER', 'ORG_AGENT')
            AND u.role NOT IN ('ADMIN', 'OPS')
            ORDER BY u.last_name ASC
        `, [masterId]);

        let rules: any[] = [];
        if (targetUserId) {
            const { rows: ruleRows } = await pool.query(`
                SELECT r.*, u.first_name, u.last_name,
                       carr.name as carrier_name, om.membership_role
                FROM organization_user_comp_rules r
                JOIN users u ON u.id = r.user_id
                LEFT JOIN carriers carr ON carr.id = r.carrier_id
                LEFT JOIN organization_memberships om ON om.user_id = u.id AND om.organization_id = r.organization_id
                WHERE r.organization_id = $1 AND r.user_id = $2
                ORDER BY r.effective_start_date DESC
            `, [masterId, targetUserId]);
            rules = ruleRows;
        }

        return NextResponse.json({ ok: true, data: { organization_id: masterId, contracts, rules, team } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
