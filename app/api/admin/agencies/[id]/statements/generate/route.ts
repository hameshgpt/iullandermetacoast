import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';

function isValidUUID(uuid: string) {
    const regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return regex.test(uuid);
}

// Generate dedupe_key based on the requirements
function generateDedupeKey(
    sourceTable: string,
    sourceId: string,
    entryType: string,
    orgId: string,
    payeeUserId: string | null,
    statementPeriod: string,
    calcVersion: number
) {
    const payee = payeeUserId || 'AGENCY';
    return `${sourceTable}:${sourceId}:${entryType}:${orgId}:${payee}:${statementPeriod}:${calcVersion}`;
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const orgId = params.id;
        if (!isValidUUID(orgId)) {
            return NextResponse.json({ ok: false, error: { message: 'Invalid UUID', code: 'BAD_REQUEST' } }, { status: 400 });
        }

        const user = await requireUser();
        
        let body: any = {};
        try {
            if (request.body) {
                body = await request.json();
            }
        } catch(e) {}

        const { policy_commission_id, chargeback_entry_id, recovery_entry_id, statement_period, period_start, period_end, phase46_run_id } = body;

        // Authorization
        let canMutate = false;
        if (user.role === 'ADMIN') {
            canMutate = true;
        } else if (user.organization_id === orgId && (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN')) {
            canMutate = true;
        }

        const client = await pool.connect();

        if (!canMutate) {
            await writeAuditLog(
                client, user.id, 'STATEMENT_MUTATION_DENIED', 'ORGANIZATION', orgId,
                null, null, 'UI_ADMIN', user.role, orgId, null, 'Insufficient permissions',
                { method: 'POST', route: '/api/admin/agencies/[id]/statements/generate', phase46_run_id, effective_role: user.membership_role || user.role }
            );
            client.release();
            return NextResponse.json({ ok: false, error: { message: 'Insufficient permissions', code: 'FORBIDDEN' } }, { status: 403 });
        }

        if (!statement_period || !period_start || !period_end) {
            client.release();
            return NextResponse.json({ ok: false, error: { message: 'Missing statement period data', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }

        // statement_period must match YYYY-MM
        if (!/^\d{4}-\d{2}$/.test(statement_period)) {
            client.release();
            return NextResponse.json({ ok: false, error: { message: 'statement_period must match YYYY-MM format', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }

        // Check date logic
        const start = new Date(period_start);
        const end = new Date(period_end);
        if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            client.release();
            return NextResponse.json({ ok: false, error: { message: 'Invalid period_start or period_end date', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }
        if (start > end) {
            client.release();
            return NextResponse.json({ ok: false, error: { message: 'period_start cannot be after period_end', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
        }

        try {
            await client.query('BEGIN');

            let generatedCount = 0;

            if (policy_commission_id) {
                // Generate for a policy commission
                if (!isValidUUID(policy_commission_id)) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'Invalid policy_commission_id', code: 'BAD_REQUEST' } }, { status: 400 });
                }

                // 1. Fetch Policy & Commission Data
                const pcRes = await client.query(`
                    SELECT pc.*, p.annual_premium as pol_annual_premium, p.carrier_id, COALESCE(p.issued_product_variant, 'FINAL_EXPENSE') as product_type, p.effective_date,
                           p.client_id, om.reports_to_user_id as manager_id, pc.agent_advance_months, COALESCE(pc.carrier_product_name, p.carrier_product_name) as carrier_product_name
                    FROM policy_commissions pc
                    JOIN policies p ON pc.policy_id = p.id
                    JOIN users u ON pc.agent_id = u.id
                    JOIN organization_memberships om ON u.id = om.user_id AND om.organization_id = pc.organization_id
                    WHERE pc.id = $1 AND pc.organization_id = $2
                `, [policy_commission_id, orgId]);

                if (pcRes.rowCount === 0) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'Commission not found', code: 'NOT_FOUND' } }, { status: 404 });
                }

                const pc = pcRes.rows[0];
                if (!pc.carrier_product_name) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'Missing carrier product for compensation calculation.', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }
                const premium = Number(pc.pol_annual_premium) || 0;
                const effDate = pc.effective_date;
                const advanceMonths = pc.agent_advance_months !== null ? Number(pc.agent_advance_months) : 9;
                const advanceFactor = advanceMonths / 12;

                // 2. Fetch Agency Contract Percent
                const orgContractRes = await client.query(`
                    SELECT top_contract_percent, allowed_agency_retention_percent
                    FROM organization_contracts
                    WHERE organization_id = $1 AND product_type = $2 AND is_active = true
                    AND carrier_id = $3
                    AND carrier_product_name = $5
                    AND daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') @> $4::date
                    ORDER BY effective_start_date DESC
                    LIMIT 1
                `, [orgId, pc.product_type, pc.carrier_id, effDate, pc.carrier_product_name]);

                if (orgContractRes.rowCount === 0) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'No active agency contract found for effective date', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }
                const agencyContractPercent = Number(orgContractRes.rows[0].top_contract_percent);

                // 3. Fetch Agent Payout Percent
                const agentRuleRes = await client.query(`
                    SELECT payout_percent
                    FROM organization_user_comp_rules
                    WHERE organization_id = $1 AND user_id = $2 AND product_type = $3
                    AND carrier_id = $4
                    AND carrier_product_name = $6
                    AND payout_role IN ('MANAGER', 'AGENT')
                    AND daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') @> $5::date
                    ORDER BY effective_start_date DESC, CASE WHEN payout_role = 'MANAGER' THEN 1 ELSE 2 END ASC
                    LIMIT 1
                `, [orgId, pc.agent_id, pc.product_type, pc.carrier_id, effDate, pc.carrier_product_name]);
                console.log("AGENT_RULE_VARS:", { orgId, agentId: pc.agent_id, productType: pc.product_type, carrierId: pc.carrier_id, effDate, carrierProductName: pc.carrier_product_name });

                if (agentRuleRes.rowCount === 0) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'No active agent comp rule found for effective date', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                }
                const agentPayoutPercent = Number(agentRuleRes.rows[0].payout_percent);

                // 4. Fetch Manager Override
                let managerOverridePercent = 0;
                let managerId = pc.manager_id;
                let hasManagerRule = false;

                if (managerId) {
                    const managerRuleRes = await client.query(`
                        SELECT payout_percent
                        FROM organization_user_comp_rules
                        WHERE organization_id = $1 AND user_id = $2 AND product_type = $3
                        AND carrier_id = $4
                        AND carrier_product_name = $6
                        AND payout_role = 'MANAGER_OVERRIDE'
                        AND daterange(effective_start_date, COALESCE(effective_end_date, 'infinity'), '[)') @> $5::date
                        ORDER BY effective_start_date DESC
                        LIMIT 1
                    `, [orgId, managerId, pc.product_type, pc.carrier_id, effDate, pc.carrier_product_name]);

                    if (managerRuleRes.rowCount && managerRuleRes.rowCount > 0) {
                        managerOverridePercent = Number(managerRuleRes.rows[0].payout_percent);
                        hasManagerRule = true;
                    }
                }

                // 5. Calculations (per amendment: divide percent by 100)
                const round2 = (num: number) => Math.round(num * 100) / 100;

                const agencyGross = round2(premium * (agencyContractPercent / 100));
                const agentPayout = round2(premium * (agentPayoutPercent / 100) * advanceFactor);
                
                let managerOverride = 0;
                if (hasManagerRule && managerOverridePercent > 0) {
                    managerOverride = round2(premium * (managerOverridePercent / 100) * advanceFactor);
                } else {
                    managerOverridePercent = 0;
                }

                const agencySpread = round2(agencyGross - agentPayout - managerOverride);

                // 6. Insert Ledger Entries
                const calcVersion = 1;
                const sourceTable = 'policy_commissions';

                // Helper to insert
                const insertLedger = async (entryType: string, amount: number, payeeType: string, payeeUserId: string | null) => {
                    const dedupeKey = generateDedupeKey(sourceTable, policy_commission_id, entryType, orgId, payeeUserId, statement_period, calcVersion);
                    
                    await client.query(`
                        INSERT INTO commission_ledger_entries (
                            organization_id, policy_id, carrier_id, client_reference, producer_user_id, manager_user_id,
                            payee_user_id, payee_type, entry_type, product_type, annual_premium, commissionable_premium,
                            agency_contract_percent, user_payout_percent, manager_override_percent, amount,
                            statement_period, period_start, period_end, source_table, source_id, calculation_version, dedupe_key, created_by_user_id
                        ) VALUES (
                            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24
                        ) ON CONFLICT (dedupe_key) DO NOTHING
                    `, [
                        orgId, pc.policy_id, pc.carrier_id, pc.client_id, pc.agent_id, managerId,
                        payeeUserId, payeeType, entryType, pc.product_type, premium, premium,
                        agencyContractPercent, agentPayoutPercent, managerOverridePercent, amount,
                        statement_period, period_start, period_end, sourceTable, policy_commission_id, calcVersion, dedupeKey, user.id
                    ]);
                };

                await insertLedger('COMMISSION_EARNED', agencyGross, 'AGENCY', null);
                await insertLedger('AGENT_PAYOUT', agentPayout, 'PRODUCER', pc.agent_id);
                if (managerOverride > 0) {
                    await insertLedger('MANAGER_OVERRIDE', managerOverride, 'MANAGER', managerId);
                }
                await insertLedger('AGENCY_SPREAD', agencySpread, 'AGENCY', null);

                generatedCount++;
            } else if (chargeback_entry_id) {
                // Generate for a chargeback entry
                if (!isValidUUID(chargeback_entry_id)) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'Invalid chargeback_entry_id', code: 'BAD_REQUEST' } }, { status: 400 });
                }

                // Look up original commission to reverse it
                const cbRes = await client.query(`
                    SELECT ce.*, cc.policy_commission_id
                    FROM chargeback_entries ce
                    JOIN chargeback_cases cc ON ce.chargeback_case_id = cc.id
                    WHERE ce.id = $1 AND cc.organization_id = $2
                `, [chargeback_entry_id, orgId]);

                if (cbRes.rowCount === 0) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'Chargeback entry not found', code: 'NOT_FOUND' } }, { status: 404 });
                }
                const cb = cbRes.rows[0];

                // Fetch original ledger entries for this policy commission
                // Assuming chargeback debit fully reverses the original agent payout for simplicity in Phase 46,
                // or we take the original percent. The user said: "Chargeback debit should reverse the correct amount based on: original commission basis, responsible producer/user, original payout rule version, applicable chargeback amount"
                
                // Let's look up the original AGENT_PAYOUT ledger entry.
                const origLedgerRes = await client.query(`
                    SELECT * FROM commission_ledger_entries
                    WHERE source_table = 'policy_commissions' AND source_id = $1
                    AND entry_type = 'AGENT_PAYOUT'
                    ORDER BY created_at DESC LIMIT 1
                `, [cb.policy_commission_id]);

                if (origLedgerRes.rowCount && origLedgerRes.rowCount > 0) {
                    const orig = origLedgerRes.rows[0];
                    const cbAmount = -Number(cb.amount); // negative for debit
                    
                    const dedupeKey = generateDedupeKey('chargeback_entries', chargeback_entry_id, 'CHARGEBACK_DEBIT', orgId, orig.payee_user_id, statement_period, 1);
                    
                    await client.query(`
                        INSERT INTO commission_ledger_entries (
                            organization_id, policy_id, carrier_id, client_reference, producer_user_id, manager_user_id,
                            payee_user_id, payee_type, entry_type, product_type, annual_premium, commissionable_premium,
                            agency_contract_percent, user_payout_percent, manager_override_percent, amount,
                            statement_period, period_start, period_end, source_table, source_id, calculation_version, dedupe_key, created_by_user_id
                        ) VALUES (
                            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24
                        ) ON CONFLICT (dedupe_key) DO NOTHING
                    `, [
                        orgId, orig.policy_id, orig.carrier_id, orig.client_reference, orig.producer_user_id, orig.manager_user_id,
                        orig.payee_user_id, orig.payee_type, 'CHARGEBACK_DEBIT', orig.product_type, orig.annual_premium, orig.commissionable_premium,
                        orig.agency_contract_percent, orig.user_payout_percent, orig.manager_override_percent, cbAmount,
                        statement_period, period_start, period_end, 'chargeback_entries', chargeback_entry_id, 1, dedupeKey, user.id
                    ]);
                    generatedCount++;
                }

            } else if (recovery_entry_id) {
                // Generate for recovery
                if (!isValidUUID(recovery_entry_id)) {
                    await client.query('ROLLBACK');
                    return NextResponse.json({ ok: false, error: { message: 'Invalid recovery_entry_id', code: 'BAD_REQUEST' } }, { status: 400 });
                }

                const recRes = await client.query(`
                    SELECT ce.*, cc.policy_commission_id
                    FROM chargeback_entries ce
                    JOIN chargeback_cases cc ON ce.chargeback_case_id = cc.id
                    WHERE ce.id = $1 AND cc.organization_id = $2
                `, [recovery_entry_id, orgId]);

                if (recRes.rowCount && recRes.rowCount > 0) {
                    const rec = recRes.rows[0];
                    const origLedgerRes = await client.query(`
                        SELECT * FROM commission_ledger_entries
                        WHERE source_table = 'policy_commissions' AND source_id = $1 AND entry_type = 'AGENT_PAYOUT'
                        ORDER BY created_at DESC LIMIT 1
                    `, [rec.policy_commission_id]);

                    if (origLedgerRes.rowCount && origLedgerRes.rowCount > 0) {
                        const orig = origLedgerRes.rows[0];
                        const recAmount = Number(rec.amount);

                        // Prevent exceeding prior chargeback debit
                        const priorDebitsRes = await client.query(`
                            SELECT SUM(amount) as total_debit
                            FROM commission_ledger_entries
                            WHERE source_table = 'chargeback_entries' AND source_id IN (
                                SELECT id FROM chargeback_entries WHERE chargeback_case_id = $1
                            ) AND payee_user_id = $2 AND entry_type = 'CHARGEBACK_DEBIT'
                        `, [rec.chargeback_case_id, orig.payee_user_id]);

                        const totalDebit = Math.abs(Number(priorDebitsRes.rows[0]?.total_debit || 0));

                        const priorCreditsRes = await client.query(`
                            SELECT SUM(amount) as total_credit
                            FROM commission_ledger_entries
                            WHERE source_table = 'chargeback_entries' AND source_id IN (
                                SELECT id FROM chargeback_entries WHERE chargeback_case_id = $1
                            ) AND payee_user_id = $2 AND entry_type = 'RECOVERY_CREDIT'
                        `, [rec.chargeback_case_id, orig.payee_user_id]);

                        const totalCredit = Number(priorCreditsRes.rows[0]?.total_credit || 0);

                        if (totalCredit + recAmount > totalDebit) {
                            await client.query('ROLLBACK');
                            return NextResponse.json({ ok: false, error: { message: 'Recovery exceeds prior chargeback debits without adjustment flag', code: 'UNPROCESSABLE_ENTITY' } }, { status: 422 });
                        }

                        const dedupeKey = generateDedupeKey('chargeback_entries', recovery_entry_id, 'RECOVERY_CREDIT', orgId, orig.payee_user_id, statement_period, 1);
                        
                        await client.query(`
                            INSERT INTO commission_ledger_entries (
                                organization_id, policy_id, carrier_id, client_reference, producer_user_id, manager_user_id,
                                payee_user_id, payee_type, entry_type, product_type, annual_premium, commissionable_premium,
                                agency_contract_percent, user_payout_percent, manager_override_percent, amount,
                                statement_period, period_start, period_end, source_table, source_id, calculation_version, dedupe_key, created_by_user_id
                            ) VALUES (
                                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24
                            ) ON CONFLICT (dedupe_key) DO NOTHING
                        `, [
                            orgId, orig.policy_id, orig.carrier_id, orig.client_reference, orig.producer_user_id, orig.manager_user_id,
                            orig.payee_user_id, orig.payee_type, 'RECOVERY_CREDIT', orig.product_type, orig.annual_premium, orig.commissionable_premium,
                            orig.agency_contract_percent, orig.user_payout_percent, orig.manager_override_percent, recAmount,
                            statement_period, period_start, period_end, 'chargeback_entries', recovery_entry_id, 1, dedupeKey, user.id
                        ]);
                        generatedCount++;
                    }
                }
            } else {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'No valid source ID provided', code: 'BAD_REQUEST' } }, { status: 400 });
            }

            await writeAuditLog(
                client, user.id, 'COMMISSION_LEDGER_GENERATED', 'ORGANIZATION', orgId,
                null, null, 'UI_ADMIN', user.role, orgId, null, null,
                { method: 'POST', route: '/api/admin/agencies/[id]/statements/generate', phase46_run_id, generated_count: generatedCount, statement_period }
            );
            await writeAuditLog(
                client, user.id, 'STATEMENT_GENERATED', 'ORGANIZATION', orgId,
                null, null, 'UI_ADMIN', user.role, orgId, null, null,
                { method: 'POST', route: '/api/admin/agencies/[id]/statements/generate', phase46_run_id, generated_count: generatedCount, statement_period }
            );

            await client.query('COMMIT');
            return NextResponse.json({ ok: true, generatedCount });
        } catch (err) {
            await client.query('ROLLBACK');
            throw err;
        } finally {
            client.release();
        }

    } catch (e: any) {
        console.error(e);
        return NextResponse.json({ ok: false, error: { message: e.message || 'Internal error', code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
