import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

function isValidUUID(uuid: string) {
    const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return regex.test(uuid);
}

async function isDownline(managerId: string, targetUserId: string, organizationId: string): Promise<boolean> {
    const res = await pool.query(`
        WITH RECURSIVE downline AS (
            SELECT user_id FROM organization_memberships WHERE user_id = $1 AND organization_id = $2 AND is_active = true
            UNION ALL
            SELECT m.user_id FROM organization_memberships m
            INNER JOIN downline d ON m.reports_to_user_id = d.user_id
            WHERE m.organization_id = $2 AND m.is_active = true
        )
        SELECT EXISTS(SELECT 1 FROM downline WHERE user_id = $3) as "isDownline";
    `, [managerId, organizationId, targetUserId]);
    return res.rows[0]?.isDownline || false;
}

export async function GET(request: NextRequest, { params }: { params: { id: string, userId: string } }) {
    try {
        const { id: orgId, userId: targetUserId } = params;
        if (!isValidUUID(orgId) || !isValidUUID(targetUserId)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid UUID', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const user = await requireUser();
        
        // Authorization
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.organization_id !== orgId) {
                return NextResponse.json({ ok: false, error: { message: 'Cannot access outside organization', code: 'FORBIDDEN' } }, { status: 403 });
            }
            if (user.membership_role === 'ORG_MANAGER') {
                const downline = await isDownline(user.id, targetUserId, orgId);
                if (!downline) {
                    return NextResponse.json({ ok: false, error: { message: 'User is not in your downline', code: 'FORBIDDEN' } }, { status: 403 });
                }
            } else if (user.membership_role === 'ORG_AGENT') {
                if (user.id !== targetUserId) {
                    return NextResponse.json({ ok: false, error: { message: 'Can only view own comp', code: 'FORBIDDEN' } }, { status: 403 });
                }
            }
        }

        const res = await pool.query(`
            SELECT * FROM organization_user_comp_rules
            WHERE organization_id = $1 AND user_id = $2
            ORDER BY effective_start_date DESC
        `, [orgId, targetUserId]);

        return NextResponse.json({ ok: true, rules: res.rows });
    } catch (e: any) {
        console.error('GET User Comp error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}

export async function POST(request: NextRequest, { params }: { params: { id: string, userId: string } }) {
    try {
        const { id: orgId, userId: targetUserId } = params;
        if (!isValidUUID(orgId) || !isValidUUID(targetUserId)) {
            console.error('Invalid UUID POST:', { orgId, targetUserId });
            return NextResponse.json({ ok: false, error: { message: 'Invalid UUID', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const user = await requireUser();
        // 1. Payload Validation
        const body = await request.json();
        const { template_id, product_type, carrier_id, carrier_product_name, payout_percent, effective_start_date, payout_role, contract_assignment_type, phase44_run_id, phase45_run_id, phase53_run_id, mode } = body;
        
        let final_payout_percent = payout_percent;
        let final_payout_role = payout_role;
        let final_advance_months = 9;

        if (template_id) {
            const tmplRes = await pool.query(`SELECT * FROM comp_payout_templates WHERE id = $1 AND is_active = true`, [template_id]);
            if (tmplRes.rowCount === 0) return NextResponse.json({ ok: false, error: { message: 'Invalid or inactive template', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            const tmpl = tmplRes.rows[0];
            final_payout_percent = parseFloat(tmpl.payout_percent);
            final_payout_role = tmpl.role_type;
            final_advance_months = tmpl.advance_months;
        } else {
            if (!product_type) return NextResponse.json({ ok: false, error: { message: 'product_type required', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            if (!carrier_id) return NextResponse.json({ ok: false, error: { message: 'carrier_id required', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            const parsed_payout_percent = typeof payout_percent === 'string' ? parseFloat(payout_percent) : payout_percent;
        if (typeof parsed_payout_percent !== 'number' || isNaN(parsed_payout_percent) || parsed_payout_percent < 0) {
            return NextResponse.json({ ok: false, error: { message: 'payout_percent must be >= 0', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }
        final_payout_percent = parsed_payout_percent;

            if (!payout_role) return NextResponse.json({ ok: false, error: { message: 'payout_role required', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }

        if (!effective_start_date || isNaN(Date.parse(effective_start_date))) return NextResponse.json({ ok: false, error: { message: 'effective_start_date invalid', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        if (!contract_assignment_type) return NextResponse.json({ ok: false, error: { message: 'contract_assignment_type required', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });

        // 2. Authorization
        let canMutate = false;
        let deniedReason = 'Insufficient permissions';
        let managerOverrideEnabled = false;
        let managerCanEditAgentComp = false;
        let managerCap: number | null = null;
        let isDownlineResult = false;
        let targetMembershipRole = null;

        if (user.role === 'ADMIN') {
            canMutate = true;
        } else if (user.role === 'OPS') {
            deniedReason = 'OPS cannot mutate compensation rules';
        } else {
            // Organization-level checks
            if (user.organization_id !== orgId) {
                deniedReason = 'Cannot mutate users outside your organization';
            } else if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN') {
                canMutate = true;
            } else if (user.membership_role === 'ORG_MANAGER') {
                const flagsRes = await pool.query(`
                    SELECT o.manager_comp_override_enabled, m.can_edit_agent_comp 
                    FROM organizations o 
                    JOIN organization_memberships m ON m.organization_id = o.id 
                    WHERE o.id = $1 AND m.user_id = $2 AND m.is_active = true
                `, [orgId, user.id]);
                managerOverrideEnabled = flagsRes.rows[0]?.manager_comp_override_enabled || false;
                managerCanEditAgentComp = flagsRes.rows[0]?.can_edit_agent_comp || false;

                if (!managerOverrideEnabled || !managerCanEditAgentComp) {
                    deniedReason = 'Manager override is not enabled or not authorized for this manager';
                } else {
                    isDownlineResult = await isDownline(user.id, targetUserId, orgId);
                    if (!isDownlineResult) {
                        deniedReason = 'Target user is not in the manager\'s recursive downline';
                    } else {
                        const tMemRes = await pool.query(`SELECT membership_role FROM organization_memberships WHERE organization_id = $1 AND user_id = $2 AND is_active = true LIMIT 1`, [orgId, targetUserId]);
                        targetMembershipRole = tMemRes.rows[0]?.membership_role;
                        if (targetMembershipRole !== 'ORG_AGENT' && targetMembershipRole !== 'PRODUCER' && targetMembershipRole !== 'AGENT') {
                            deniedReason = 'Managers can only edit compensation for agents/producers';
                        } else {
                            canMutate = true;
                        }
                    }
                }
            } else if (user.membership_role === 'ORG_AGENT') {
                deniedReason = 'Agents cannot mutate compensation rules';
            }
        }

        if (!canMutate) {
            await writeAuditLog(
                null, user.id, 'COMP_RULE_MUTATION_DENIED', 'COMP_RULE', targetUserId,
                null, null, 'UI_ADMIN', user.role, orgId, targetUserId, deniedReason,
                { method: 'POST', route: '/api/admin/agencies/[id]/users/[userId]/comp', phase44_run_id, phase45_run_id, effective_role: user.membership_role || user.role, manager_override_enabled: managerOverrideEnabled, can_edit_agent_comp: managerCanEditAgentComp, is_downline: isDownlineResult, target_membership_role: targetMembershipRole }
            );
            return NextResponse.json({ ok: false, error: { message: deniedReason, code: 'FORBIDDEN' } }, { status: 403 });
        }

        // Verify target user belongs to org
        const memCheck = await pool.query(`SELECT 1 FROM organization_memberships WHERE organization_id = $1 AND user_id = $2 AND is_active = true`, [orgId, targetUserId]);
        if (memCheck.rowCount === 0) {
            return NextResponse.json({ ok: false, error: { message: 'User does not belong to organization', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }

        let expansionProducts = [];
        if (template_id || !carrier_product_name) {
            const contractQuery = `
                SELECT c.carrier_id, c.carrier_product_name, c.product_type, carr.name as carrier_name
                FROM organization_contracts c
                LEFT JOIN carriers carr ON carr.id = c.carrier_id
                WHERE c.organization_id = $1 AND c.is_active = true
                ${(!template_id && carrier_id) ? 'AND c.carrier_id = $2::uuid' : ''}
                AND daterange($${(!template_id && carrier_id) ? 3 : 2}::date, 'infinity', '[)') && daterange(c.effective_start_date, COALESCE(c.effective_end_date, 'infinity'), '[)')
            `;
            const contractParams = (!template_id && carrier_id) ? [orgId, carrier_id, effective_start_date] : [orgId, effective_start_date];
            const contractsRes = await pool.query(contractQuery, contractParams);
            if (contractsRes.rowCount === 0) {
                return NextResponse.json({ ok: false, error: { message: 'No agency comp schedule exists for this selection to expand.', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            }
            
            // Filter to matching product_type if provided from UI and not a full template expansion
            if (!template_id && product_type) {
                expansionProducts = contractsRes.rows.filter(r => r.product_type === product_type);
                if (expansionProducts.length === 0) {
                    return NextResponse.json({ ok: false, error: { message: 'No agency comp schedule exists matching this product type to expand.', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }
            } else {
                expansionProducts = contractsRes.rows;
            }
        } else {
            const carrRes = await pool.query(`SELECT name FROM carriers WHERE id = $1`, [carrier_id]);
            expansionProducts = [{ carrier_id, carrier_product_name, product_type, carrier_name: carrRes.rows[0]?.name }];
        }

        const client = await pool.connect();
        try {
            if (mode !== 'preview') {
                await client.query('BEGIN');
            }
            
            let insertedRules = [];
            let projectedRules = [];

            for (const prod of expansionProducts) {
                const p_carrier_id = prod.carrier_id;
                const p_carrier_product_name = prod.carrier_product_name;
                const p_product_type = prod.product_type;
                const p_carrier_name = prod.carrier_name;

                // 3. Cap Enforcement per product
                const capRes = await client.query(`
                    SELECT top_contract_percent, allowed_agency_retention_percent
                    FROM organization_contracts
                    WHERE organization_id = $1
                      AND product_type = $2
                      AND carrier_id = $4::uuid
                      AND carrier_product_name = $5
                      AND is_active = true
                      AND daterange($3::date, 'infinity', '[)') && daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)')
                    ORDER BY effective_start_date DESC LIMIT 1
                `, [orgId, p_product_type, effective_start_date, p_carrier_id, p_carrier_product_name]);

                if (capRes.rowCount === 0) {
                    if (mode !== 'preview') await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: `No agency comp schedule exists for ${p_carrier_product_name}. Contact Master Admin.`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }

                const effectiveCap = capRes.rows[0].allowed_agency_retention_percent !== null 
                    ? Number(capRes.rows[0].top_contract_percent) - Number(capRes.rows[0].allowed_agency_retention_percent)
                    : Number(capRes.rows[0].top_contract_percent);

                if (final_payout_percent > effectiveCap) {
                    if (mode !== 'preview') await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: `Payout cannot exceed your agency max comp of ${effectiveCap}% for ${p_carrier_product_name}.`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }

                let specificManagerCap = null;
                if (user.membership_role === 'ORG_MANAGER') {
                    const mCapRes = await client.query(`
                        SELECT MAX(payout_percent) as max_payout
                        FROM organization_user_comp_rules
                        WHERE user_id = $1 AND organization_id = $2 AND product_type = $3
                        AND carrier_id = $5::uuid
                        AND carrier_product_name = $7
                        AND contract_assignment_type = $6
                        AND daterange($4::date, 'infinity', '[)') && daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)')
                    `, [user.id, orgId, p_product_type, effective_start_date, p_carrier_id, contract_assignment_type, p_carrier_product_name]);
                    
                    specificManagerCap = mCapRes.rows[0]?.max_payout !== null ? Number(mCapRes.rows[0].max_payout) : null;
                    if (specificManagerCap === null) {
                        if (mode !== 'preview') await client.query('ROLLBACK');
                        return NextResponse.json({ ok: false, error: { message: `Manager has no active compensation authority for ${p_carrier_product_name}.`, code: 'INTERNAL_ERROR' } }, { status: 422 });
                    }
                    if (final_payout_percent > specificManagerCap) {
                        if (mode !== 'preview') await client.query('ROLLBACK');
                        return NextResponse.json({ ok: false, error: { message: `Manager cannot set agent payout above manager authority cap of ${specificManagerCap}% for ${p_carrier_product_name}.`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                    }
                }

                if (mode === 'preview') {
                    projectedRules.push({
                        carrier_name: p_carrier_name,
                        carrier_product_name: p_carrier_product_name,
                        product_type: p_product_type,
                        effectiveCap,
                        final_payout_percent,
                        effective_start_date,
                    });
                } else {
                    // 4. Data Handling & Overlap per product
                    const activeRes = await client.query(`
                        SELECT id FROM organization_user_comp_rules
                        WHERE organization_id = $1 AND user_id = $2 AND product_type = $3 AND payout_role = $4 AND carrier_id = $5::uuid AND carrier_product_name = $6 AND effective_end_date IS NULL
                    `, [orgId, targetUserId, p_product_type, final_payout_role, p_carrier_id, p_carrier_product_name]);

                    for (const row of activeRes.rows) {
                        await client.query(`UPDATE organization_user_comp_rules SET effective_end_date = GREATEST(effective_start_date, NOW()) WHERE id = $1`, [row.id]);
                    }

                    // Insert new rule
                    const insertRes = await client.query(`
                        INSERT INTO organization_user_comp_rules (organization_id, user_id, product_type, carrier_id, carrier_product_name, payout_role, contract_assignment_type, payout_percent, effective_start_date, created_by_user_id)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                        RETURNING *
                    `, [orgId, targetUserId, p_product_type, p_carrier_id, p_carrier_product_name, final_payout_role, contract_assignment_type, final_payout_percent, effective_start_date, user.id]);

                    insertedRules.push(insertRes.rows[0]);
                }
            }

            if (mode === 'preview') {
                return NextResponse.json({ ok: true, projected_rules: projectedRules, expanded_count: projectedRules.length });
            }

            await client.query('COMMIT');

            // 5. Audit Logging
            await writeAuditLog(
                pool, user.id, 'COMP_RULE_CREATED', 'COMP_RULE',
                insertedRules[0].id, null, { insertedRules }, 'UI_ADMIN', user.role, orgId, targetUserId, null,
                { method: 'POST', route: '/api/admin/agencies/[id]/users/[userId]/comp', phase44_run_id, phase45_run_id, effective_role: user.membership_role || user.role, manager_override_enabled: managerOverrideEnabled, can_edit_agent_comp: managerCanEditAgentComp, target_membership_role: targetMembershipRole, is_downline: isDownlineResult }
            );

            return NextResponse.json({ ok: true, rule: insertedRules[0], expanded_count: insertedRules.length });

        } catch (dbError: any) {
            console.error('INNER CATCH dbError:', typeof dbError, dbError, 'Message:', dbError?.message);
            await client.query('ROLLBACK');
            
            // Map DB Trigger exceptions to 422
            if (dbError?.message?.includes('exceed')) {
                return NextResponse.json({ ok: false, error: { message: dbError.message, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            }
            if (dbError?.message?.includes('Overlapping')) {
                return NextResponse.json({ ok: false, error: { message: dbError.message, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            }
            if (dbError?.message?.includes('No agency comp schedule exists')) {
                return NextResponse.json({ ok: false, error: { message: dbError.message, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            }
            throw dbError;
        } finally {
            client.release();
        }

    } catch (e: any) {
        console.error('POST User Comp error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
