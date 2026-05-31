import { pool } from '../db/pool';

export async function createPayPeriod(params: {
    period_type: string;
    period_start_date: string;
    period_end_date: string;
    organization_id?: string;
    payout_date?: string;
}) {
    const { rows } = await pool.query(`
        INSERT INTO pay_periods (period_type, period_start_date, period_end_date, organization_id, payout_date, status)
        VALUES ($1, $2, $3, $4, $5, 'DRAFT')
        RETURNING *
    `, [params.period_type, params.period_start_date, params.period_end_date, params.organization_id || null, params.payout_date || null]);
    return rows[0];
}

export async function generateStatements(payPeriodId: string, actorId: string) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Check if period is DRAFT or OPEN
        const { rows: periods } = await client.query(`SELECT status FROM pay_periods WHERE id = $1 FOR UPDATE`, [payPeriodId]);
        if (!periods.length) throw new Error('Pay period not found');
        const periodStatus = periods[0].status;
        if (periodStatus === 'LOCKED' || periodStatus === 'CLOSED') {
            throw new Error('Cannot regenerate statements for a locked or closed pay period.');
        }

        // Idempotent reset: delete existing statements for this period
        await client.query(`DELETE FROM producer_statements WHERE pay_period_id = $1`, [payPeriodId]);
        await client.query(`DELETE FROM agency_statements WHERE pay_period_id = $1`, [payPeriodId]);
        // Also clear pay_period_id from policy_commissions for this period
        await client.query(`UPDATE policy_commissions SET pay_period_id = NULL WHERE pay_period_id = $1`, [payPeriodId]);

        // Find eligible commissions using canonical payroll_eligible_commissions_v1 query
        // Eligibility gates:
        // 1. comp_status = CALCULATED (compensation engine resolved)
        // 2. commission_status = PAID (carrier has paid)
        // 3. agent_commission_amount > 0 (positive payout)
        // 4. payout_status not in PAID, REVERSED (not already paid/reversed)
        // 5. pay_period_id IS NULL (not assigned to another period)
        // 6. Not already in a non-voided producer statement line (double-pay guard)
        // 7. Not test data
        // FOR UPDATE OF pc provides row-level locking to prevent concurrent generation
        const eligibleCommissionsQuery = `
            SELECT pc.*, p.application_id, a.carrier_id
            FROM policy_commissions pc
            JOIN policies p ON pc.policy_id = p.id
            JOIN applications a ON p.application_id = a.id
            WHERE pc.comp_status = 'CALCULATED'
              AND pc.commission_status = 'PAID'
              AND pc.agent_commission_amount > 0
              AND pc.payout_status NOT IN ('PAID', 'REVERSED', 'HELD')
              AND pc.pay_period_id IS NULL
              AND NOT EXISTS (
                  SELECT 1 FROM producer_statement_lines psl
                  JOIN producer_statements ps ON psl.producer_statement_id = ps.id
                  WHERE psl.policy_commission_id = pc.id
                    AND ps.status NOT IN ('VOIDED')
              )
              AND (pc.is_test_data IS NULL OR pc.is_test_data = false)
            FOR UPDATE OF pc
        `;
        const { rows: commissions } = await client.query(eligibleCommissionsQuery);

        if (commissions.length === 0) {
            await client.query('COMMIT');
            return { message: 'No eligible commissions found for statement generation.' };
        }

        // Tag commissions to this period
        const commIds = commissions.map(c => c.id);
        await client.query(`UPDATE policy_commissions SET pay_period_id = $1 WHERE id = ANY($2)`, [payPeriodId, commIds]);

        // Group by user and organization for producers
        const producerMaps: Record<string, any> = {};
        const agencyMaps: Record<string, any> = {};

        for (const c of commissions) {
            const orgId = c.organization_id;
            const agentId = c.agent_id;
            const prodKey = `${orgId}-${agentId}`;

            // Producer aggregations
            if (!producerMaps[prodKey]) {
                producerMaps[prodKey] = {
                    orgId, agentId,
                    gross: 0,
                    lines: []
                };
            }
            producerMaps[prodKey].gross += Number(c.confirmed_commission_amount || c.estimated_commission || 0);
            producerMaps[prodKey].lines.push(c);

            // Agency aggregations
            if (!agencyMaps[orgId]) {
                agencyMaps[orgId] = {
                    orgId,
                    gross_reconciled: 0,
                    producer_payout: 0,
                    retained_override: 0,
                    lines: []
                };
            }
            agencyMaps[orgId].gross_reconciled += Number(c.agency_gross_commission || 0);
            agencyMaps[orgId].producer_payout += Number(c.agent_commission_amount || 0);
            agencyMaps[orgId].retained_override += Number(c.agency_net_override_spread || 0);
            agencyMaps[orgId].lines.push(c);
        }

        // Insert Producer Statements
        for (const key in producerMaps) {
            const pm = producerMaps[key];
            const netPayable = pm.gross; // Adjustments/Chargebacks later if implemented in snapshot
            const { rows: pStmt } = await client.query(`
                INSERT INTO producer_statements (pay_period_id, organization_id, user_id, gross_confirmed_commission, net_payable, generated_by)
                VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING id
            `, [payPeriodId, pm.orgId, pm.agentId, pm.gross, netPayable, actorId]);
            const stmtId = pStmt[0].id;

            // Insert Lines
            for (const c of pm.lines) {
                const snapshot = {
                    policy_commission_id: c.id,
                    organization_contract_id: c.organization_contract_id,
                    organization_user_comp_rule_id: c.organization_user_comp_rule_id,
                    calc_version: c.calc_version,
                    reconciliation_status: c.reconciliation_status,
                    payout_status: c.payout_status,
                    estimated_commission: c.estimated_commission,
                    confirmed_commission_amount: c.confirmed_commission_amount,
                    agency_comp_percent: c.agency_comp_percent,
                    agency_gross_commission: c.agency_gross_commission,
                    agent_commission_percent: c.agent_commission_percent,
                    agent_commission_amount: c.agent_commission_amount,
                    agency_net_override_spread: c.agency_net_override_spread,
                    snapshot_top_contract_percent: c.snapshot_top_contract_percent,
                    snapshot_allowed_agency_retention_percent: c.snapshot_allowed_agency_retention_percent,
                    snapshot_payout_percent: c.snapshot_payout_percent,
                    snapshot_contract_assignment_type: c.snapshot_contract_assignment_type,
                    snapshot_payout_role: c.snapshot_payout_role,
                    snapshot_organization_id: c.snapshot_organization_id
                };

                const payableAmount = Number(c.confirmed_commission_amount || c.estimated_commission || 0);
                await client.query(`
                    INSERT INTO producer_statement_lines (producer_statement_id, policy_commission_id, line_type, application_id, policy_id, carrier_id, expected_commission_amount, confirmed_commission_amount, payable_amount, calc_snapshot)
                    VALUES ($1, $2, 'COMMISSION', $3, $4, $5, $6, $7, $8, $9)
                `, [stmtId, c.id, c.application_id, c.policy_id, c.carrier_id, c.estimated_commission, c.confirmed_commission_amount, payableAmount, snapshot]);
            }
        }

        // Insert Agency Statements
        for (const orgId in agencyMaps) {
            const am = agencyMaps[orgId];
            const netSettlement = am.retained_override;
            const { rows: aStmt } = await client.query(`
                INSERT INTO agency_statements (pay_period_id, organization_id, gross_reconciled_commission, producer_payout_total, retained_override_total, net_settlement_amount, generated_by)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING id
            `, [payPeriodId, orgId, am.gross_reconciled, am.producer_payout, am.retained_override, netSettlement, actorId]);
            const stmtId = aStmt[0].id;

            // Insert Lines
            for (const c of am.lines) {
                const snapshot = {
                    policy_commission_id: c.id,
                    organization_contract_id: c.organization_contract_id,
                    organization_user_comp_rule_id: c.organization_user_comp_rule_id,
                    calc_version: c.calc_version,
                    reconciliation_status: c.reconciliation_status,
                    payout_status: c.payout_status,
                    estimated_commission: c.estimated_commission,
                    confirmed_commission_amount: c.confirmed_commission_amount,
                    agency_comp_percent: c.agency_comp_percent,
                    agency_gross_commission: c.agency_gross_commission,
                    agent_commission_percent: c.agent_commission_percent,
                    agent_commission_amount: c.agent_commission_amount,
                    agency_net_override_spread: c.agency_net_override_spread,
                    snapshot_top_contract_percent: c.snapshot_top_contract_percent,
                    snapshot_allowed_agency_retention_percent: c.snapshot_allowed_agency_retention_percent,
                    snapshot_payout_percent: c.snapshot_payout_percent,
                    snapshot_contract_assignment_type: c.snapshot_contract_assignment_type,
                    snapshot_payout_role: c.snapshot_payout_role,
                    snapshot_organization_id: c.snapshot_organization_id
                };

                const netAmount = Number(c.agency_net_override_spread || 0);
                await client.query(`
                    INSERT INTO agency_statement_lines (agency_statement_id, policy_commission_id, line_type, gross_commission_amount, producer_payout_amount, retained_override_amount, net_amount, calc_snapshot)
                    VALUES ($1, $2, 'COMMISSION', $3, $4, $5, $6, $7)
                `, [stmtId, c.id, c.agency_gross_commission, c.agent_commission_amount, c.agency_net_override_spread, netAmount, snapshot]);
            }
        }

        // Update period status
        await client.query(`UPDATE pay_periods SET status = 'OPEN', updated_at = NOW() WHERE id = $1`, [payPeriodId]);

        // Audit Trail
        await client.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload, created_at)
            VALUES ($1, 'STATEMENTS_GENERATED', 'PAY_PERIOD', $2, $3, NOW())
        `, [actorId, payPeriodId, { generated_commissions: commissions.length }]);

        await client.query('COMMIT');
        return { message: 'Statements generated successfully', generated_count: commissions.length };

    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}

export async function lockPayPeriod(payPeriodId: string, actorId: string) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { rows } = await client.query(`UPDATE pay_periods SET status = 'LOCKED', locked_by = $1, locked_at = NOW(), updated_at = NOW() WHERE id = $2 AND status IN ('DRAFT', 'OPEN') RETURNING *`, [actorId, payPeriodId]);
        if (!rows.length) throw new Error('Could not lock pay period (not found or invalid state)');
        
        await client.query(`UPDATE producer_statements SET status = 'LOCKED', locked_at = NOW() WHERE pay_period_id = $1`, [payPeriodId]);
        await client.query(`UPDATE agency_statements SET status = 'LOCKED', locked_at = NOW() WHERE pay_period_id = $1`, [payPeriodId]);

        await client.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload, created_at)
            VALUES ($1, 'PAY_PERIOD_LOCKED', 'PAY_PERIOD', $2, '{}', NOW())
        `, [actorId, payPeriodId]);

        await client.query('COMMIT');
        return rows[0];
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}

export async function closePayPeriod(payPeriodId: string, actorId: string) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { rows } = await client.query(`UPDATE pay_periods SET status = 'CLOSED', closed_by = $1, closed_at = NOW(), updated_at = NOW() WHERE id = $2 AND status = 'LOCKED' RETURNING *`, [actorId, payPeriodId]);
        if (!rows.length) throw new Error('Could not close pay period (must be LOCKED)');
        
        await client.query(`UPDATE producer_statements SET status = 'FINALIZED' WHERE pay_period_id = $1`, [payPeriodId]);
        await client.query(`UPDATE agency_statements SET status = 'FINALIZED' WHERE pay_period_id = $1`, [payPeriodId]);

        await client.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload, created_at)
            VALUES ($1, 'PAY_PERIOD_CLOSED', 'PAY_PERIOD', $2, '{}', NOW())
        `, [actorId, payPeriodId]);

        await client.query('COMMIT');
        return rows[0];
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}

export async function repairStatementLine(lineId: string, statementType: 'PRODUCER' | 'AGENCY', newPayableAmount: number, adminId: string, note: string) {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        // Set the session variable to bypass the immutability trigger
        await client.query(`SET LOCAL "mcf.bypass_immutability" = 'true'`);

        let tableName = statementType === 'PRODUCER' ? 'producer_statement_lines' : 'agency_statement_lines';
        let amountCol = statementType === 'PRODUCER' ? 'payable_amount' : 'net_amount';

        const { rows: oldLines } = await client.query(`SELECT * FROM ${tableName} WHERE id = $1`, [lineId]);
        if (!oldLines.length) throw new Error('Line not found');

        // Execute the repair
        const { rows: updatedLines } = await client.query(`
            UPDATE ${tableName} 
            SET ${amountCol} = $1 
            WHERE id = $2
            RETURNING *
        `, [newPayableAmount, lineId]);

        // Audit the manual repair
        await client.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload, created_at)
            VALUES ($1, 'STATEMENT_LINE_REPAIRED', $2, $3, $4, NOW())
        `, [adminId, statementType + '_LINE', lineId, { 
            old_amount: oldLines[0][amountCol], 
            new_amount: newPayableAmount,
            justification: note
        }]);

        await client.query('COMMIT');
        return updatedLines[0];
    } catch (e) {
        await client.query('ROLLBACK');
        throw e;
    } finally {
        client.release();
    }
}
