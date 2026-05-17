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
        const { 
            template_id, manager_personal_template_id, manager_override_template_id, 
            product_type, carrier_id, carrier_product_name, 
            payout_percent, manager_personal_payout_percent, manager_override_percent,
            effective_start_date, payout_role, contract_assignment_type, 
            phase44_run_id, phase45_run_id, phase53_run_id, mode 
        } = body;
        
        let rulesToProcess: { percent: number, role: string, template_id?: string }[] = [];

        if (template_id) {
            const tmplRes = await pool.query(`SELECT * FROM comp_payout_templates WHERE id = $1 AND is_active = true`, [template_id]);
            if ((tmplRes.rowCount ?? 0) === 0) return NextResponse.json({ ok: false, error: { message: 'Invalid or inactive template', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            rulesToProcess.push({ percent: parseFloat(tmplRes.rows[0].payout_percent), role: tmplRes.rows[0].role_type, template_id });
        } else if (manager_personal_template_id || manager_override_template_id) {
            if (manager_personal_template_id) {
                const tmplRes = await pool.query(`SELECT * FROM comp_payout_templates WHERE id = $1 AND is_active = true`, [manager_personal_template_id]);
                if ((tmplRes.rowCount ?? 0) > 0) rulesToProcess.push({ percent: parseFloat(tmplRes.rows[0].payout_percent), role: 'MANAGER', template_id: manager_personal_template_id });
            }
            if (manager_override_template_id) {
                const tmplRes = await pool.query(`SELECT * FROM comp_payout_templates WHERE id = $1 AND is_active = true`, [manager_override_template_id]);
                if ((tmplRes.rowCount ?? 0) > 0) rulesToProcess.push({ percent: parseFloat(tmplRes.rows[0].payout_percent), role: 'MANAGER_OVERRIDE', template_id: manager_override_template_id });
            }
        } else {
            if (manager_personal_payout_percent !== undefined) rulesToProcess.push({ percent: parseFloat(manager_personal_payout_percent), role: 'MANAGER' });
            if (manager_override_percent !== undefined) rulesToProcess.push({ percent: parseFloat(manager_override_percent), role: 'MANAGER_OVERRIDE' });
            if (payout_percent !== undefined && payout_role) rulesToProcess.push({ percent: parseFloat(payout_percent), role: payout_role });
        }

        if (rulesToProcess.length === 0) return NextResponse.json({ ok: false, error: { message: 'No valid rules provided', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });

        for (const r of rulesToProcess) {
            if (isNaN(r.percent) || r.percent < 0) return NextResponse.json({ ok: false, error: { message: 'payout_percent must be >= 0', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }

        if (!effective_start_date || isNaN(Date.parse(effective_start_date))) return NextResponse.json({ ok: false, error: { message: 'effective_start_date invalid', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        if (!contract_assignment_type) return NextResponse.json({ ok: false, error: { message: 'contract_assignment_type required', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        if (!['INTERNAL_PAYOUT', 'DIRECT_DOWNLINE_CONTRACT'].includes(contract_assignment_type)) {
            return NextResponse.json({ ok: false, error: { message: `Invalid contract_assignment_type: ${contract_assignment_type}`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }

        // 2. Authorization
        let canMutate = false;
        let deniedReason = 'Insufficient permissions';
        let managerOverrideEnabled = false;
        let managerCanEditAgentComp = false;
        let isDownlineResult = false;
        let targetMembershipRole = null;

        if (user.role === 'ADMIN') {
            canMutate = true;
        } else if (user.role === 'OPS') {
            deniedReason = 'OPS cannot mutate compensation rules';
        } else {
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
                { method: 'POST', route: '/api/admin/agencies/[id]/users/[userId]/comp', effective_role: user.membership_role || user.role }
            );
            return NextResponse.json({ ok: false, error: { message: deniedReason, code: 'FORBIDDEN' } }, { status: 403 });
        }

        // Verify target user belongs to org
        const memCheck = await pool.query(`SELECT 1 FROM organization_memberships WHERE organization_id = $1 AND user_id = $2 AND is_active = true`, [orgId, targetUserId]);
        if ((memCheck.rowCount ?? 0) === 0) return NextResponse.json({ ok: false, error: { message: 'User does not belong to organization', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });

        let expansionProducts = [];
        if (template_id || manager_personal_template_id || manager_override_template_id || !carrier_product_name) {
            const contractQuery = `
                SELECT c.carrier_id, c.carrier_product_name, c.product_type, carr.name as carrier_name
                FROM organization_contracts c
                LEFT JOIN carriers carr ON carr.id = c.carrier_id
                WHERE c.organization_id = $1 AND c.is_active = true
                ${(!template_id && !manager_personal_template_id && !manager_override_template_id && carrier_id) ? 'AND c.carrier_id = $2::uuid' : ''}
                AND daterange($${(!template_id && !manager_personal_template_id && !manager_override_template_id && carrier_id) ? 3 : 2}::date, 'infinity', '[)') && daterange(c.effective_start_date, COALESCE(c.effective_end_date, 'infinity'), '[)')
            `;
            const contractParams = (!template_id && !manager_personal_template_id && !manager_override_template_id && carrier_id) ? [orgId, carrier_id, effective_start_date] : [orgId, effective_start_date];
            const contractsRes = await pool.query(contractQuery, contractParams);
            if ((contractsRes.rowCount ?? 0) === 0) return NextResponse.json({ ok: false, error: { message: 'No agency comp schedule exists for this selection to expand.', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            
            if (!template_id && !manager_personal_template_id && !manager_override_template_id && product_type) {
                expansionProducts = contractsRes.rows.filter(r => r.product_type === product_type);
                if (expansionProducts.length === 0) return NextResponse.json({ ok: false, error: { message: 'No matching product type to expand.', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            } else {
                expansionProducts = contractsRes.rows;
            }
        } else {
            const carrRes = await pool.query(`SELECT name FROM carriers WHERE id = $1`, [carrier_id]);
            expansionProducts = [{ carrier_id, carrier_product_name, product_type, carrier_name: carrRes.rows[0]?.name }];
        }

        const client = await pool.connect();
        try {
            if (mode !== 'preview') await client.query('BEGIN');
            
            let insertedRules = [];
            let projectedRules = [];

            for (const prod of expansionProducts) {
                const { carrier_id: p_carrier_id, carrier_product_name: p_carrier_product_name, product_type: p_product_type, carrier_name: p_carrier_name } = prod;

                // 3. Cap Enforcement
                const capRes = await client.query(`
                    SELECT top_contract_percent, allowed_agency_retention_percent
                    FROM organization_contracts
                    WHERE organization_id = $1 AND product_type = $2 AND carrier_id = $4::uuid AND carrier_product_name = $5 AND is_active = true
                      AND daterange($3::date, 'infinity', '[)') && daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)')
                    ORDER BY effective_start_date DESC LIMIT 1
                `, [orgId, p_product_type, effective_start_date, p_carrier_id, p_carrier_product_name]);

                if ((capRes.rowCount ?? 0) === 0) {
                    if (mode !== 'preview') await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: `No agency comp schedule exists for ${p_carrier_product_name}. Contact Master Admin.`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }

                const effectiveCap = capRes.rows[0].allowed_agency_retention_percent !== null 
                    ? Number(capRes.rows[0].top_contract_percent) - Number(capRes.rows[0].allowed_agency_retention_percent)
                    : Number(capRes.rows[0].top_contract_percent);

                // Fetch current active rules to validate caps against existing states if partial updates
                let agentPercent = 0;
                let managerOverridePercent = 0;
                let managerPersonalPercent = 0;

                // For Cap A: agent payout + manager override <= org max
                // We are setting MANAGER_OVERRIDE
                for (const rule of rulesToProcess) {
                    if (rule.role === 'MANAGER') managerPersonalPercent = rule.percent;
                    if (rule.role === 'MANAGER_OVERRIDE') managerOverridePercent = rule.percent;
                    if (rule.role === 'AGENT') agentPercent = rule.percent;
                }

                if (managerPersonalPercent > 0 && managerPersonalPercent > effectiveCap) {
                    if (mode !== 'preview') await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: `Manager personal payout cannot exceed your agency max comp of ${effectiveCap}% for ${p_carrier_product_name}.`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }

                let isManagerOverrideSet = rulesToProcess.some(r => r.role === 'MANAGER_OVERRIDE');
                let isAgentSet = rulesToProcess.some(r => r.role === 'AGENT');
                let agentPercentFound = isAgentSet;

                if (isAgentSet || isManagerOverrideSet) {
                    // Fetch existing missing component if one is being updated
                    if (isAgentSet && !isManagerOverrideSet) {
                        // Find active manager above that agent
                        const mgrRes = await client.query(`
                            SELECT ucr.payout_percent 
                            FROM organization_user_comp_rules ucr
                            JOIN organization_memberships om ON ucr.user_id = om.reports_to_user_id
                            WHERE om.user_id = $1 AND om.organization_id = $2 AND om.is_active = true
                            AND ucr.organization_id = $2 AND ucr.carrier_id = $3::uuid AND ucr.carrier_product_name = $4 AND ucr.payout_role = 'MANAGER_OVERRIDE'
                            AND ucr.effective_end_date IS NULL
                            LIMIT 1
                        `, [targetUserId, orgId, p_carrier_id, p_carrier_product_name]);
                        if ((mgrRes.rowCount ?? 0) > 0) managerOverridePercent = Number(mgrRes.rows[0].payout_percent);
                    } else if (isManagerOverrideSet && !isAgentSet) {
                        // We are setting manager override for a manager. Check agents reporting to this manager.
                        const agRes = await client.query(`
                            SELECT MAX(ucr.payout_percent) as max_agent_payout
                            FROM organization_user_comp_rules ucr
                            JOIN organization_memberships om ON ucr.user_id = om.user_id
                            WHERE om.reports_to_user_id = $1 AND om.organization_id = $2 AND om.is_active = true
                            AND ucr.organization_id = $2 AND ucr.carrier_id = $3::uuid AND ucr.carrier_product_name = $4 AND ucr.payout_role = 'AGENT'
                            AND ucr.effective_end_date IS NULL
                        `, [targetUserId, orgId, p_carrier_id, p_carrier_product_name]);
                        if ((agRes.rowCount ?? 0) > 0 && agRes.rows[0].max_agent_payout !== null) {
                            agentPercent = Number(agRes.rows[0].max_agent_payout);
                            agentPercentFound = true;
                        }
                    }

                    if (agentPercent + managerOverridePercent > effectiveCap) {
                        if (mode !== 'preview') await client.query('ROLLBACK');
                        return NextResponse.json({ ok: false, error: { message: `Agent payout plus manager override cannot exceed agency max comp of ${effectiveCap}% for ${p_carrier_product_name}.`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                    }
                }

                // If user is ORG_MANAGER, we must also enforce manager's specific authority cap
                if (user.membership_role === 'ORG_MANAGER') {
                    const mCapRes = await client.query(`
                        SELECT MAX(payout_percent) as max_payout
                        FROM organization_user_comp_rules
                        WHERE user_id = $1 AND organization_id = $2 AND product_type = $3
                        AND carrier_id = $5::uuid AND carrier_product_name = $7 AND contract_assignment_type = $6
                        AND daterange($4::date, 'infinity', '[)') && daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)')
                    `, [user.id, orgId, p_product_type, effective_start_date, p_carrier_id, contract_assignment_type, p_carrier_product_name]);
                    
                    const specificManagerCap = mCapRes.rows[0]?.max_payout !== null ? Number(mCapRes.rows[0].max_payout) : null;
                    if (specificManagerCap === null) {
                        if (mode !== 'preview') await client.query('ROLLBACK');
                        return NextResponse.json({ ok: false, error: { message: `Manager has no active compensation authority for ${p_carrier_product_name}.`, code: 'INTERNAL_ERROR' } }, { status: 422 });
                    }
                    for (const rule of rulesToProcess) {
                        if (rule.percent > specificManagerCap) {
                            if (mode !== 'preview') await client.query('ROLLBACK');
                            return NextResponse.json({ ok: false, error: { message: `Manager cannot set agent payout above manager authority cap of ${specificManagerCap}% for ${p_carrier_product_name}.`, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                        }
                    }
                }

                if (mode === 'preview') {
                    projectedRules.push({
                        carrier_name: p_carrier_name,
                        carrier_product_name: p_carrier_product_name,
                        product_type: p_product_type,
                        effectiveCap,
                        agentPercent,
                        agentPercentFound,
                        managerPersonalPercent,
                        managerOverridePercent,
                        totalUsed: agentPercent + managerOverridePercent,
                        remainingSpread: effectiveCap - (agentPercent + managerOverridePercent),
                        effective_start_date,
                    });
                } else {
                    for (const rule of rulesToProcess) {
                        const activeRes = await client.query(`
                            SELECT id FROM organization_user_comp_rules
                            WHERE organization_id = $1 AND user_id = $2 AND product_type = $3 AND payout_role = $4 AND carrier_id = $5::uuid AND carrier_product_name = $6 AND effective_end_date IS NULL
                        `, [orgId, targetUserId, p_product_type, rule.role, p_carrier_id, p_carrier_product_name]);

                        for (const row of activeRes.rows) {
                            await client.query(`UPDATE organization_user_comp_rules SET effective_end_date = GREATEST(effective_start_date, NOW()) WHERE id = $1`, [row.id]);
                        }

                        const insertRes = await client.query(`
                            INSERT INTO organization_user_comp_rules (organization_id, user_id, product_type, carrier_id, carrier_product_name, payout_role, contract_assignment_type, payout_percent, effective_start_date, created_by_user_id)
                            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                            RETURNING *
                        `, [orgId, targetUserId, p_product_type, p_carrier_id, p_carrier_product_name, rule.role, contract_assignment_type, rule.percent, effective_start_date, user.id]);

                        insertedRules.push(insertRes.rows[0]);
                    }
                }
            }

            if (mode === 'preview') {
                return NextResponse.json({ ok: true, projected_rules: projectedRules, expanded_count: projectedRules.length });
            }

            await client.query('COMMIT');

            await writeAuditLog(
                pool, user.id, 'COMP_RULE_CREATED', 'COMP_RULE',
                insertedRules[0]?.id, null, { insertedRules }, 'UI_ADMIN', user.role, orgId, targetUserId, null,
                { method: 'POST', route: '/api/admin/agencies/[id]/users/[userId]/comp', effective_role: user.membership_role || user.role }
            );

            return NextResponse.json({ ok: true, rule: insertedRules[0], expanded_count: insertedRules.length });

        } catch (dbError: any) {
            console.error('INNER CATCH dbError:', dbError);
            await client.query('ROLLBACK');
            
            if (dbError?.message?.includes('exceed')) return NextResponse.json({ ok: false, error: { message: dbError.message, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            if (dbError?.message?.includes('Overlapping')) return NextResponse.json({ ok: false, error: { message: dbError.message, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            if (dbError?.message?.includes('No agency comp schedule exists')) return NextResponse.json({ ok: false, error: { message: dbError.message, code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
            
            throw dbError;
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('POST User Comp error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}

