import { pool } from '../db/pool';
import { AppUser } from '../db/with-db-session';

const ALLOWED_SOURCES: Record<string, Set<string>> = {
    book_value_snapshots: new Set([
        'persistency_30',
        'persistency_60',
        'persistency_90',
        'chargeback_reversal_rate',
        'chargeback_case_rate',
        'total_reversal_amount',
        'net_after_chargebacks_and_spend',
        'active_producer_count',
    ]),
    book_cohort_snapshots: new Set([
        'persistency_60',
        'persistency_90',
        'net_after_chargebacks',
        'active_in_force',
    ]),
    book_concentration_snapshots: new Set([
        'top_1_carrier_share',
        'top_3_carrier_share',
        'top_1_producer_share',
        'top_5_manager_share',
    ]),
};

const MANAGER_DOWNLINE_CTE = `
    WITH RECURSIVE primary_memberships AS (
        SELECT DISTINCT ON (user_id) user_id, organization_id
        FROM public.organization_memberships
        WHERE is_active = true
        ORDER BY user_id, is_primary DESC, created_at DESC
    ),
    manager_downline AS (
        SELECT m.id AS agent_id, ARRAY[m.id] AS path
        FROM public.users m
        WHERE m.id = $1
        UNION ALL
        SELECT child.id AS agent_id, md.path || child.id
        FROM public.users child
        JOIN primary_memberships child_om ON child_om.user_id = child.id
        JOIN manager_downline md ON child.manager_id = md.agent_id
        WHERE child_om.organization_id = $2 AND NOT child.id = ANY(md.path)
    )
`;

export class BookIntelligenceAlertsService {
    
    public static async generateAlertsForSnapshot(snapshotDate: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const rulesRes = await client.query(`SELECT * FROM book_alert_rules WHERE is_enabled = true`);
            const rules = rulesRes.rows;

            const firedDedupeKeys: string[] = [];
            const successfullyEvaluatedRuleIds: string[] = [];
            const skippedRuleIds: string[] = [];

            for (const rule of rules) {
                const metric = rule.metric_name;
                const lookback = rule.lookback_days;
                const source = rule.metadata?.source;

                if (source === 'book_snapshot_runs') {
                    continue; 
                }

                let table = source || 'book_value_snapshots';
                let sqlColumn = metric;
                
                if (!source && metric.includes('share')) table = 'book_concentration_snapshots';
                if (!source && metric.includes('cohort')) table = 'book_cohort_snapshots';

                if (!ALLOWED_SOURCES[table] || !ALLOWED_SOURCES[table].has(metric)) {
                    console.warn(`Skipping rule ${rule.rule_key}: Invalid source ${table} or metric ${metric}`);
                    skippedRuleIds.push(rule.id);
                    continue;
                }

                let selectColumns = `scope_type, organization_id, target_user_id, carrier_id, NULL::date as cohort_month`;
                if (table === 'book_concentration_snapshots') {
                    selectColumns = `scope_type, organization_id, NULL::uuid as target_user_id, NULL::uuid as carrier_id, NULL::date as cohort_month`;
                } else if (table === 'book_cohort_snapshots') {
                    selectColumns = `scope_type, organization_id, target_user_id, carrier_id, cohort_month`;
                    if (sqlColumn.startsWith('cohort_')) sqlColumn = sqlColumn.replace('cohort_', '');
                }

                const rowsCheck = await client.query(`SELECT 1 FROM ${table} WHERE snapshot_date = $1 LIMIT 1`, [snapshotDate]);
                if (rowsCheck.rows.length === 0) {
                    skippedRuleIds.push(rule.id);
                    continue;
                }

                const dedupePrefix = `$2 || '|' || $2 || '|' || c.scope_type || '|' || COALESCE(c.organization_id::text, '') || '|' || COALESCE(c.target_user_id::text, '') || '|' || COALESCE(c.carrier_id::text, '') || '|' || COALESCE(c.cohort_month::text, '') || '|' || $4`;
                const absoluteDedupePrefix = `$2 || '|' || $2 || '|' || scope_type || '|' || COALESCE(organization_id::text, '') || '|' || COALESCE(target_user_id::text, '') || '|' || COALESCE(carrier_id::text, '') || '|' || COALESCE(cohort_month::text, '') || '|' || $4`;

                if (rule.operator.startsWith('DELTA')) {
                    const priorDateRes = await client.query(`
                        SELECT TO_CHAR(snapshot_date, 'YYYY-MM-DD') AS snapshot_date
                        FROM book_snapshot_runs 
                        WHERE status = 'SUCCESS' AND snapshot_date <= ($1::date - ($2::int * INTERVAL '1 day'))
                        ORDER BY snapshot_date DESC LIMIT 1
                    `, [snapshotDate, lookback]);
                    
                    if (priorDateRes.rows.length === 0) {
                        skippedRuleIds.push(rule.id);
                        continue; 
                    }
                    
                    const priorSnapshotDate = priorDateRes.rows[0].snapshot_date;

                    let calc = `c.val - p.val`;
                    if (metric === 'net_after_chargebacks_and_spend' || metric === 'active_producer_count' || metric === 'total_reversal_amount') {
                        calc = `CASE 
                                    WHEN p.val = 0 AND c.val > 0 THEN 1 
                                    WHEN p.val = 0 THEN 0 
                                    ELSE (c.val::numeric - p.val::numeric) / ABS(p.val::numeric) 
                                END`;
                    }
                    const sqlOp = rule.operator === 'DELTA_DOWN' ? '<=' : '>=';
                    const thresh = rule.operator === 'DELTA_DOWN' ? -rule.threshold_value : rule.threshold_value;

                    const query = `
                        INSERT INTO book_intelligence_alerts (
                            rule_id, rule_key, dedupe_key,
                            alert_date, snapshot_date, alert_type, severity, scope_type, 
                            organization_id, target_user_id, carrier_id, cohort_month,
                            metric_name, metric_value, threshold_value, comparison_value,
                            title, message, status, metadata
                        )
                        WITH curr AS (
                            SELECT ${selectColumns}, ${sqlColumn} as val FROM ${table} WHERE snapshot_date = $1
                        ),
                        past AS (
                            SELECT ${selectColumns}, ${sqlColumn} as val FROM ${table} WHERE snapshot_date = $9
                        )
                        SELECT 
                            $8, $2,
                            ${dedupePrefix},
                            $1::date, $1::date, $2, $3, c.scope_type,
                            c.organization_id, c.target_user_id, c.carrier_id, c.cohort_month,
                            $4, c.val, $5, p.val,
                            $6, 'Metric changed from ' || p.val || ' to ' || c.val || ' since ' || $9::text || '.', 'OPEN',
                            $10::jsonb || jsonb_build_object('first_detected_snapshot_date', $1::text, 'last_seen_snapshot_date', $1::text, 'occurrence_count', 1)
                        FROM curr c
                        JOIN past p ON p.scope_type = c.scope_type 
                            AND p.organization_id IS NOT DISTINCT FROM c.organization_id
                            AND p.target_user_id IS NOT DISTINCT FROM c.target_user_id
                            AND p.carrier_id IS NOT DISTINCT FROM c.carrier_id
                            ${table === 'book_cohort_snapshots' ? 'AND p.cohort_month IS NOT DISTINCT FROM c.cohort_month' : ''}
                        WHERE ${calc} ${sqlOp} $7::numeric
                        ON CONFLICT (dedupe_key) 
                        DO UPDATE SET 
                            metric_value = EXCLUDED.metric_value,
                            comparison_value = EXCLUDED.comparison_value,
                            threshold_value = EXCLUDED.threshold_value,
                            title = EXCLUDED.title,
                            message = EXCLUDED.message,
                            severity = EXCLUDED.severity,
                            snapshot_date = EXCLUDED.snapshot_date,
                            updated_at = NOW(),
                            status = CASE 
                                WHEN book_intelligence_alerts.status = 'DISMISSED' THEN 'DISMISSED'
                                WHEN book_intelligence_alerts.status = 'RESOLVED' THEN 'OPEN'
                                WHEN book_intelligence_alerts.status = 'ACKNOWLEDGED' THEN 'ACKNOWLEDGED'
                                ELSE 'OPEN'
                            END,
                            metadata = book_intelligence_alerts.metadata || jsonb_build_object(
                                'last_seen_snapshot_date', EXCLUDED.snapshot_date,
                                'occurrence_count', COALESCE((book_intelligence_alerts.metadata->>'occurrence_count')::int, 1) + 1
                            )
                        RETURNING dedupe_key
                    `;
                    
                    const queryRes = await client.query(query, [
                        snapshotDate, rule.rule_key, rule.severity, rule.metric_name, rule.threshold_value,
                        `${metric} ${rule.operator.replace('_', ' ')} by ${rule.threshold_value}`, thresh, rule.id, priorSnapshotDate, JSON.stringify(rule.metadata || {})
                    ]);
                    firedDedupeKeys.push(...queryRes.rows.map(r => r.dedupe_key));
                    successfullyEvaluatedRuleIds.push(rule.id);
                } else {
                    const sqlOp = rule.operator === 'LT' ? '<' : rule.operator === 'LTE' ? '<=' : rule.operator === 'GT' ? '>' : '>=';
                    const query = `
                        INSERT INTO book_intelligence_alerts (
                            rule_id, rule_key, dedupe_key,
                            alert_date, snapshot_date, alert_type, severity, scope_type, 
                            organization_id, target_user_id, carrier_id, cohort_month,
                            metric_name, metric_value, threshold_value, comparison_value,
                            title, message, status, metadata
                        )
                        WITH src AS (
                            SELECT ${selectColumns}, ${sqlColumn} as val FROM ${table} WHERE snapshot_date = $1
                        )
                        SELECT 
                            $7, $2,
                            ${absoluteDedupePrefix},
                            $1::date, $1::date, $2, $3, scope_type,
                            organization_id, target_user_id, carrier_id, cohort_month,
                            $4, val, $5, NULL,
                            $6, 'Metric value ' || val || ' triggered threshold ${rule.threshold_value}.', 'OPEN',
                            $8::jsonb || jsonb_build_object('first_detected_snapshot_date', $1::text, 'last_seen_snapshot_date', $1::text, 'occurrence_count', 1)
                        FROM src
                        WHERE val ${sqlOp} $5::numeric
                        ON CONFLICT (dedupe_key)
                        DO UPDATE SET 
                            metric_value = EXCLUDED.metric_value,
                            comparison_value = EXCLUDED.comparison_value,
                            threshold_value = EXCLUDED.threshold_value,
                            title = EXCLUDED.title,
                            message = EXCLUDED.message,
                            severity = EXCLUDED.severity,
                            snapshot_date = EXCLUDED.snapshot_date,
                            updated_at = NOW(),
                            status = CASE 
                                WHEN book_intelligence_alerts.status = 'DISMISSED' THEN 'DISMISSED'
                                WHEN book_intelligence_alerts.status = 'RESOLVED' THEN 'OPEN'
                                WHEN book_intelligence_alerts.status = 'ACKNOWLEDGED' THEN 'ACKNOWLEDGED'
                                ELSE 'OPEN'
                            END,
                            metadata = book_intelligence_alerts.metadata || jsonb_build_object(
                                'last_seen_snapshot_date', EXCLUDED.snapshot_date,
                                'occurrence_count', COALESCE((book_intelligence_alerts.metadata->>'occurrence_count')::int, 1) + 1
                            )
                        RETURNING dedupe_key
                    `;
                    const queryRes = await client.query(query, [
                        snapshotDate, rule.rule_key, rule.severity, rule.metric_name, rule.threshold_value,
                        `${metric} is ${rule.operator} ${rule.threshold_value}`, rule.id, JSON.stringify(rule.metadata || {})
                    ]);
                    firedDedupeKeys.push(...queryRes.rows.map(r => r.dedupe_key));
                    successfullyEvaluatedRuleIds.push(rule.id);
                }
            }

            if (successfullyEvaluatedRuleIds.length > 0) {
                let resolveQuery = `
                    UPDATE book_intelligence_alerts
                    SET status = 'RESOLVED',
                        resolved_at = NOW(),
                        metadata = metadata || jsonb_build_object('auto_resolved', true),
                        updated_at = NOW()
                    WHERE status IN ('OPEN', 'ACKNOWLEDGED')
                      AND rule_id = ANY($1)
                `;
                const resolveParams: any[] = [successfullyEvaluatedRuleIds];
                
                if (firedDedupeKeys.length > 0) {
                    resolveQuery += ` AND dedupe_key != ALL($2)`;
                    resolveParams.push(firedDedupeKeys);
                }

                await client.query(resolveQuery, resolveParams);
            }

            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            console.error('Failed to generate alerts', e);
            throw e;
        } finally {
            client.release();
        }
    }

    public static async generateSystemHealthAlerts(snapshotDate: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const rulesRes = await client.query(`SELECT * FROM book_alert_rules WHERE is_enabled = true AND metadata->>'source' = 'book_snapshot_runs'`);
            const rules = rulesRes.rows;
            const firedDedupeKeys: string[] = [];
            const successfullyEvaluatedRuleIds: string[] = [];

            for (const rule of rules) {
                let valQuery = '';
                if (rule.rule_key === 'system_last_run_failed') {
                    valQuery = `SELECT CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END as val FROM book_snapshot_runs ORDER BY started_at DESC LIMIT 1`;
                } else if (rule.rule_key === 'system_snapshot_stale') {
                    valQuery = `SELECT EXTRACT(EPOCH FROM NOW() - completed_at)/3600 as val FROM book_snapshot_runs WHERE status = 'SUCCESS' ORDER BY completed_at DESC LIMIT 1`;
                } else if (rule.rule_key === 'system_missing_table_rows') {
                    valQuery = `SELECT CASE WHEN value_rows = 0 OR cohort_rows = 0 OR concentration_rows = 0 THEN 1 ELSE 0 END as val FROM book_snapshot_runs WHERE status = 'SUCCESS' ORDER BY completed_at DESC LIMIT 1`;
                } else if (rule.rule_key === 'system_running_stuck') {
                    valQuery = `SELECT COALESCE(MAX(EXTRACT(EPOCH FROM NOW() - started_at)/60), 0) as val FROM book_snapshot_runs WHERE status = 'RUNNING'`;
                } else {
                    continue;
                }

                const sqlOp = rule.operator === 'LT' ? '<' : rule.operator === 'LTE' ? '<=' : rule.operator === 'GT' ? '>' : '>=';
                
                const query = `
                    INSERT INTO book_intelligence_alerts (
                        rule_id, rule_key, dedupe_key,
                        alert_date, snapshot_date, alert_type, severity, scope_type, 
                        metric_name, metric_value, threshold_value,
                        title, message, status, metadata
                    )
                    WITH src AS ( ${valQuery} )
                    SELECT 
                        $7, $2,
                        $2 || '|' || $2 || '|GLOBAL|||||' || $4,
                        $1::date, $1::date, $2, $3, 'GLOBAL',
                        $4, val, $5, 
                        $6, 'System health threshold exceeded for ' || $4 || ': ' || val, 'OPEN',
                        $8::jsonb || jsonb_build_object('first_detected_snapshot_date', $1::text, 'last_seen_snapshot_date', $1::text, 'occurrence_count', 1)
                    FROM src
                    WHERE val ${sqlOp} $5::numeric
                    ON CONFLICT (dedupe_key)
                    DO UPDATE SET 
                        metric_value = EXCLUDED.metric_value,
                        threshold_value = EXCLUDED.threshold_value,
                        title = EXCLUDED.title,
                        message = EXCLUDED.message,
                        severity = EXCLUDED.severity,
                        snapshot_date = EXCLUDED.snapshot_date,
                        updated_at = NOW(),
                        status = CASE 
                            WHEN book_intelligence_alerts.status = 'DISMISSED' THEN 'DISMISSED'
                            WHEN book_intelligence_alerts.status = 'RESOLVED' THEN 'OPEN'
                            WHEN book_intelligence_alerts.status = 'ACKNOWLEDGED' THEN 'ACKNOWLEDGED'
                            ELSE 'OPEN'
                        END,
                        metadata = book_intelligence_alerts.metadata || jsonb_build_object(
                            'last_seen_snapshot_date', EXCLUDED.snapshot_date,
                            'occurrence_count', COALESCE((book_intelligence_alerts.metadata->>'occurrence_count')::int, 1) + 1
                        )
                    RETURNING dedupe_key
                `;

                const queryRes = await client.query(query, [
                    snapshotDate, rule.rule_key, rule.severity, rule.metric_name, rule.threshold_value,
                    `${rule.metric_name} triggered system health threshold`, rule.id, JSON.stringify(rule.metadata || {})
                ]);
                firedDedupeKeys.push(...queryRes.rows.map((r: any) => r.dedupe_key));
                successfullyEvaluatedRuleIds.push(rule.id);
            }

            if (successfullyEvaluatedRuleIds.length > 0) {
                let resolveQuery = `
                    UPDATE book_intelligence_alerts
                    SET status = 'RESOLVED',
                        resolved_at = NOW(),
                        metadata = metadata || jsonb_build_object('auto_resolved', true),
                        updated_at = NOW()
                    WHERE status IN ('OPEN', 'ACKNOWLEDGED')
                      AND rule_id = ANY($1)
                `;
                const resolveParams: any[] = [successfullyEvaluatedRuleIds];
                
                if (firedDedupeKeys.length > 0) {
                    resolveQuery += ` AND dedupe_key != ALL($2)`;
                    resolveParams.push(firedDedupeKeys);
                }

                await client.query(resolveQuery, resolveParams);
            }

            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            console.error('Failed to generate system health alerts', e);
        } finally {
            client.release();
        }
    }

    public static async getAlertsForUser(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', filters: any = {}) {
        let conditions: string[] = [];
        let params: any[] = [];
        
        const addFilterConditions = () => {
            if (filters.statuses && filters.statuses.length > 0) {
                const validStatuses = filters.statuses.filter((s: string) => ['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'DISMISSED'].includes(s));
                if (validStatuses.length > 0) {
                    params.push(validStatuses);
                    conditions.push(`status = ANY($${params.length})`);
                } else {
                    conditions.push(`status = 'OPEN'`);
                }
            } else {
                conditions.push(`status = 'OPEN'`);
            }
            if (filters.severity && ['CRITICAL', 'WARNING', 'INFO'].includes(filters.severity)) {
                params.push(filters.severity);
                conditions.push(`severity = $${params.length}`);
            }
            if (filters.organization_id) {
                params.push(filters.organization_id);
                conditions.push(`organization_id = $${params.length}`);
            }
            if (filters.target_user_id) {
                params.push(filters.target_user_id);
                conditions.push(`target_user_id = $${params.length}`);
            }
            if (filters.carrier_id) {
                params.push(filters.carrier_id);
                conditions.push(`carrier_id = $${params.length}`);
            }
            if (filters.scope_type && ['GLOBAL','ORG','MANAGER','AGENT','SYSTEM'].includes(filters.scope_type)) {
                params.push(filters.scope_type);
                conditions.push(`scope_type = $${params.length}`);
            }
            if (filters.rule_key) {
                params.push(filters.rule_key);
                conditions.push(`rule_key = $${params.length}`);
            }
        };

        if (user.role === 'ADMIN' || user.role === 'OPS') {
            if (scopeType === 'GLOBAL') {
                // allow all
            } else if (scopeType === 'ORG_DOWNLINE') {
                conditions.push(`scope_type = 'ORG'`);
            } else if (scopeType === 'MANAGER_DOWNLINE') {
                conditions.push(`scope_type = 'MANAGER'`);
            } else if (scopeType === 'SELF_ONLY') {
                conditions.push(`scope_type = 'AGENT'`);
            }
            addFilterConditions();
        } else if ((user.role as string) === 'AGENCY') {
            if (scopeType === 'ORG_DOWNLINE') {
                params.push(user.organization_id);
                conditions.push(`scope_type IN ('ORG', 'MANAGER', 'AGENT') AND organization_id = $1`);
            } else {
                return []; 
            }
            addFilterConditions();
        } else if (user.role === 'MANAGER') {
            if (scopeType === 'MANAGER_DOWNLINE') {
                params.push(user.id);
                params.push(user.organization_id);
                addFilterConditions();
                
                const query = `
                    ${MANAGER_DOWNLINE_CTE}
                    SELECT * FROM book_intelligence_alerts
                    WHERE (
                        (scope_type = 'MANAGER' AND target_user_id = $1 AND organization_id = $2)
                        OR
                        (scope_type = 'AGENT' AND organization_id = $2 AND target_user_id IN (SELECT agent_id FROM manager_downline))
                    )
                    ${conditions.length > 0 ? ' AND ' + conditions.join(' AND ') : ''}
                    ORDER BY 
                        CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'WARNING' THEN 2 ELSE 3 END,
                        created_at DESC
                `;
                const res = await pool.query(query, params);
                return res.rows;
            } else {
                return [];
            }
        } else if ((user.role as string) === 'PRODUCER') {
            if (scopeType === 'SELF_ONLY') {
                params.push(user.id);
                conditions.push(`scope_type = 'AGENT' AND target_user_id = $1`);
            } else {
                return [];
            }
            addFilterConditions();
        }

        if (conditions.length === 0) return [];

        const query = `
            SELECT * FROM book_intelligence_alerts
            WHERE ${conditions.join(' AND ')}
            ORDER BY 
                CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'WARNING' THEN 2 ELSE 3 END,
                created_at DESC
        `;
        
        const res = await pool.query(query, params);
        return res.rows;
    }

    public static async acknowledgeAlert(alertId: string, user: AppUser) {
        const alertRes = await pool.query('SELECT * FROM book_intelligence_alerts WHERE id = $1', [alertId]);
        if (alertRes.rows.length === 0) throw new Error("Alert not found");
        const alert = alertRes.rows[0];

        let authorized = false;
        if (user.role === 'ADMIN' || user.role === 'OPS') {
            authorized = true;
        } else if ((user.role as string) === 'AGENCY' && alert.organization_id === user.organization_id) {
            authorized = true;
        } else if (user.role === 'MANAGER' && alert.organization_id === user.organization_id) {
            if (alert.scope_type === 'MANAGER' && alert.target_user_id === user.id) {
                authorized = true;
            } else if (alert.scope_type === 'AGENT') {
                const checkRes = await pool.query(`
                    ${MANAGER_DOWNLINE_CTE}
                    SELECT 1 FROM manager_downline WHERE agent_id = $3 LIMIT 1
                `, [user.id, user.organization_id, alert.target_user_id]);
                if (checkRes.rows.length > 0) authorized = true;
            }
        } else if ((user.role as string) === 'PRODUCER' && alert.target_user_id === user.id) {
            authorized = true;
        }

        if (!authorized) throw new Error("Unauthorized to acknowledge this alert");
        if (alert.status !== 'OPEN') throw new Error("Can only acknowledge OPEN alerts");

        const query = `
            UPDATE book_intelligence_alerts
            SET status = 'ACKNOWLEDGED',
                updated_at = NOW(),
                acknowledged_at = NOW(),
                acknowledged_by_user_id = $1
            WHERE id = $2 AND status = 'OPEN'
            RETURNING *
        `;
        const res = await pool.query(query, [user.id, alertId]);
        return res.rows[0];
    }

    public static async dismissAlert(alertId: string, user: AppUser) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            throw new Error("Only Admin/Ops can dismiss alerts");
        }
        const alertRes = await pool.query('SELECT status FROM book_intelligence_alerts WHERE id = $1', [alertId]);
        if (alertRes.rows.length === 0) throw new Error("Alert not found");
        if (!['OPEN', 'ACKNOWLEDGED'].includes(alertRes.rows[0].status)) {
            throw new Error("Can only dismiss OPEN or ACKNOWLEDGED alerts");
        }

        const query = `
            UPDATE book_intelligence_alerts
            SET status = 'DISMISSED',
                updated_at = NOW(),
                dismissed_at = NOW(),
                dismissed_by_user_id = $1
            WHERE id = $2
            RETURNING *
        `;
        const res = await pool.query(query, [user.id, alertId]);
        return res.rows[0];
    }

    public static async resolveAlert(alertId: string, user: AppUser) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            throw new Error("Only Admin/Ops can manually resolve alerts");
        }
        const alertRes = await pool.query('SELECT status FROM book_intelligence_alerts WHERE id = $1', [alertId]);
        if (alertRes.rows.length === 0) throw new Error("Alert not found");
        if (!['OPEN', 'ACKNOWLEDGED'].includes(alertRes.rows[0].status)) {
            throw new Error("Can only resolve OPEN or ACKNOWLEDGED alerts");
        }

        const query = `
            UPDATE book_intelligence_alerts
            SET status = 'RESOLVED',
                updated_at = NOW(),
                resolved_at = NOW(),
                resolved_by_user_id = $1
            WHERE id = $2
            RETURNING *
        `;
        const res = await pool.query(query, [user.id, alertId]);
        return res.rows[0];
    }

    public static async updateAlertStatus(alertId: string, status: 'ACKNOWLEDGED' | 'DISMISSED' | 'RESOLVED', user: AppUser) {
        if (status === 'ACKNOWLEDGED') return this.acknowledgeAlert(alertId, user);
        if (status === 'DISMISSED') return this.dismissAlert(alertId, user);
        if (status === 'RESOLVED') return this.resolveAlert(alertId, user);
        throw new Error("Invalid status update");
    }

    public static async getAlertRules() {
        const query = `SELECT * FROM book_alert_rules ORDER BY scope_type, metric_name`;
        const res = await pool.query(query);
        return res.rows;
    }

    public static async updateAlertRule(ruleId: string, updates: any, user: AppUser) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            throw new Error("Unauthorized");
        }

        const ruleRes = await pool.query('SELECT * FROM book_alert_rules WHERE id = $1', [ruleId]);
        if (ruleRes.rows.length === 0) throw new Error("Rule not found");
        const existing = ruleRes.rows[0];

        let isEnabled = existing.is_enabled;
        if ('is_enabled' in updates) {
            if (typeof updates.is_enabled !== 'boolean') throw new Error("is_enabled must be a boolean");
            isEnabled = updates.is_enabled;
        }

        let severity = existing.severity;
        if ('severity' in updates) {
            if (!['INFO', 'WARNING', 'CRITICAL'].includes(updates.severity)) throw new Error("severity must be INFO, WARNING, or CRITICAL");
            severity = updates.severity;
        }

        let thresholdValue = existing.threshold_value;
        if ('threshold_value' in updates) {
            if (typeof updates.threshold_value !== 'number' || !Number.isFinite(updates.threshold_value)) throw new Error("threshold_value must be a finite number");
            thresholdValue = updates.threshold_value;
        }
        
        let lookbackDays = existing.lookback_days;
        if ('lookback_days' in updates) {
            if (typeof updates.lookback_days !== 'number' || !Number.isInteger(updates.lookback_days) || updates.lookback_days < 1 || updates.lookback_days > 365) {
                throw new Error("lookback_days must be an integer between 1 and 365");
            }
            lookbackDays = updates.lookback_days;
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const newValues = {
                is_enabled: isEnabled,
                severity,
                threshold_value: thresholdValue,
                lookback_days: lookbackDays
            };
            const prevValues = {
                is_enabled: existing.is_enabled,
                severity: existing.severity,
                threshold_value: existing.threshold_value,
                lookback_days: existing.lookback_days
            };

            const updateRes = await client.query(`
                UPDATE book_alert_rules
                SET is_enabled = $1, severity = $2, threshold_value = $3, lookback_days = $4, updated_at = NOW()
                WHERE id = $5
                RETURNING *
            `, [isEnabled, severity, thresholdValue, lookbackDays, ruleId]);

            await client.query(`
                INSERT INTO book_alert_rule_audit (rule_id, changed_by_user_id, previous_values, new_values)
                VALUES ($1, $2, $3, $4)
            `, [ruleId, user.id, prevValues, newValues]);

            await client.query('COMMIT');
            return updateRes.rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }
}
