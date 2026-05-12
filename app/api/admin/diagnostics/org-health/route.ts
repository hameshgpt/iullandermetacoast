import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const client = await pool.connect();
        
        try {
            // 1. active users missing active primary membership
            const { rows: missingPrimary } = await client.query(`
                SELECT id, first_name, last_name, role 
                FROM users 
                WHERE status = 'ACTIVE' 
                AND role IN ('AGENT', 'MANAGER')
                AND id NOT IN (SELECT user_id FROM organization_memberships WHERE is_primary = true AND is_active = true)
            `);

            // 2. users.organization_id mismatches vs primary membership org
            const { rows: orgMismatches } = await client.query(`
                SELECT u.id, u.first_name, u.last_name, u.organization_id as user_org_id, om.organization_id as membership_org_id 
                FROM users u 
                JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true AND om.is_active = true
                WHERE u.organization_id != om.organization_id
            `);

            // 3. cross-org reports_to violations
            const { rows: crossOrgReports } = await client.query(`
                SELECT om.user_id, om.organization_id as user_org_id, om.reports_to_user_id, mgr_om.organization_id as manager_org_id
                FROM organization_memberships om
                JOIN organization_memberships mgr_om ON om.reports_to_user_id = mgr_om.user_id AND mgr_om.is_primary = true
                WHERE om.organization_id != mgr_om.organization_id
                AND om.is_active = true AND mgr_om.is_active = true
            `);

            // 4. orphaned policy_commissions missing snapshot fields
            const { rows: missingSnapshots } = await client.query(`
                SELECT id, policy_id, organization_id, comp_status 
                FROM policy_commissions 
                WHERE comp_status = 'CALCULATED' 
                AND (snapshot_top_contract_percent IS NULL OR snapshot_payout_percent IS NULL OR snapshot_contract_assignment_type IS NULL)
            `);

            // 5. overlapping/conflicting organization_user_comp_rules
            const { rows: overlappingRules } = await client.query(`
                SELECT user_id, organization_id, carrier_id, product_type, COUNT(*) as active_rules
                FROM organization_user_comp_rules
                WHERE (effective_end_date IS NULL OR effective_end_date > CURRENT_DATE)
                GROUP BY user_id, organization_id, carrier_id, product_type
                HAVING COUNT(*) > 1
            `);

            // 6. organizations missing active contracts
            const { rows: missingContracts } = await client.query(`
                SELECT id, name FROM organizations 
                WHERE is_active = true 
                AND id NOT IN (SELECT organization_id FROM organization_contracts WHERE is_active = true)
            `);

            // 7. organizations with active agents but no valid comp rules
            const { rows: agentsWithoutRules } = await client.query(`
                SELECT o.id, o.name, COUNT(u.id) as active_agents 
                FROM organizations o
                JOIN organization_memberships om ON o.id = om.organization_id AND om.is_active = true
                JOIN users u ON om.user_id = u.id AND u.role = 'AGENT' AND u.status = 'ACTIVE'
                LEFT JOIN organization_user_comp_rules r ON r.organization_id = o.id AND (r.effective_end_date IS NULL OR r.effective_end_date > CURRENT_DATE)
                WHERE r.id IS NULL
                GROUP BY o.id, o.name
            `);

            return NextResponse.json({
                ok: true,
                data: {
                    missingPrimary,
                    orgMismatches,
                    crossOrgReports,
                    missingSnapshots,
                    overlappingRules,
                    missingContracts,
                    agentsWithoutRules
                }
            });

        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('Diagnostics org-health error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
