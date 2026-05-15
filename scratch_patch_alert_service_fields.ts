import fs from 'fs';
const file = 'lib/services/book-intelligence-alerts.service.ts';
let code = fs.readFileSync(file, 'utf-8');

const newMethod = `
    public static async generateAlertsForSnapshot(snapshotDate: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const rulesRes = await client.query(\`SELECT * FROM book_alert_rules WHERE is_enabled = true\`);
            const rules = rulesRes.rows;

            for (const rule of rules) {
                const metric = rule.metric_name;
                const lookback = rule.lookback_days;
                let table = 'book_value_snapshots';
                let selectColumns = \`scope_type, organization_id, target_user_id, carrier_id, NULL::date as cohort_month\`;
                let sqlColumn = metric;
                
                if (metric.includes('share')) {
                    table = 'book_concentration_snapshots';
                    selectColumns = \`scope_type, organization_id, NULL::uuid as target_user_id, NULL::uuid as carrier_id, NULL::date as cohort_month\`;
                } else if (metric.includes('cohort')) {
                    table = 'book_cohort_snapshots';
                    selectColumns = \`scope_type, organization_id, target_user_id, carrier_id, cohort_month\`;
                    if (sqlColumn.startsWith('cohort_')) sqlColumn = sqlColumn.replace('cohort_', '');
                }

                if (rule.operator.startsWith('DELTA')) {
                    let calc = \`c.val - p.val\`;
                    if (metric === 'net_after_chargebacks_and_spend' || metric === 'active_producer_count' || metric === 'total_reversal_amount') {
                        calc = \`CASE WHEN p.val = 0 THEN 0 ELSE (c.val::numeric - p.val::numeric) / ABS(p.val::numeric) END\`;
                    }
                    const sqlOp = rule.operator === 'DELTA_DOWN' ? '<=' : '>=';
                    const thresh = rule.operator === 'DELTA_DOWN' ? -rule.threshold_value : rule.threshold_value;

                    const query = \`
                        INSERT INTO book_intelligence_alerts (
                            rule_id, rule_key, dedupe_key,
                            alert_date, snapshot_date, alert_type, severity, scope_type, 
                            organization_id, target_user_id, carrier_id, cohort_month,
                            metric_name, metric_value, threshold_value, comparison_value,
                            title, message, status
                        )
                        WITH curr AS (
                            SELECT \${selectColumns}, \${sqlColumn} as val FROM \${table} WHERE snapshot_date = $1
                        ),
                        past AS (
                            SELECT \${selectColumns}, \${sqlColumn} as val FROM \${table} WHERE snapshot_date = ($1::date - INTERVAL '\${lookback} days')::date
                        )
                        SELECT 
                            $8, $2,
                            CURRENT_DATE || '|' || $2 || '|' || $2 || '|' || c.scope_type || '|' || COALESCE(c.organization_id::text, '') || '|' || COALESCE(c.target_user_id::text, '') || '|' || COALESCE(c.carrier_id::text, '') || '|' || COALESCE(c.cohort_month::text, '') || '|' || $4,
                            CURRENT_DATE, $1, $2, $3, c.scope_type,
                            c.organization_id, c.target_user_id, c.carrier_id, c.cohort_month,
                            $4, c.val, $5, p.val,
                            $6, 'Metric changed from ' || p.val || ' to ' || c.val || ' over \${lookback} days.', 'OPEN'
                        FROM curr c
                        JOIN past p ON p.scope_type = c.scope_type 
                            AND p.organization_id IS NOT DISTINCT FROM c.organization_id
                            AND p.target_user_id IS NOT DISTINCT FROM c.target_user_id
                            AND p.carrier_id IS NOT DISTINCT FROM c.carrier_id
                            \${table === 'book_cohort_snapshots' ? 'AND p.cohort_month IS NOT DISTINCT FROM c.cohort_month' : ''}
                        WHERE \${calc} \${sqlOp} $7::numeric
                        ON CONFLICT (dedupe_key) 
                        DO UPDATE SET 
                            metric_value = EXCLUDED.metric_value,
                            comparison_value = EXCLUDED.comparison_value,
                            snapshot_date = EXCLUDED.snapshot_date,
                            updated_at = NOW()
                    \`;
                    
                    await client.query(query, [
                        snapshotDate, rule.rule_key, rule.severity, rule.metric_name, rule.threshold_value,
                        \`\${metric} \${rule.operator.replace('_', ' ')} by \${rule.threshold_value}\`, thresh, rule.id
                    ]);
                } else {
                    const sqlOp = rule.operator === 'LT' ? '<' : rule.operator === 'LTE' ? '<=' : rule.operator === 'GT' ? '>' : '>=';
                    const query = \`
                        INSERT INTO book_intelligence_alerts (
                            rule_id, rule_key, dedupe_key,
                            alert_date, snapshot_date, alert_type, severity, scope_type, 
                            organization_id, target_user_id, carrier_id, cohort_month,
                            metric_name, metric_value, threshold_value, comparison_value,
                            title, message, status
                        )
                        WITH src AS (
                            SELECT \${selectColumns}, \${sqlColumn} as val FROM \${table} WHERE snapshot_date = $1
                        )
                        SELECT 
                            $7, $2,
                            CURRENT_DATE || '|' || $2 || '|' || $2 || '|' || scope_type || '|' || COALESCE(organization_id::text, '') || '|' || COALESCE(target_user_id::text, '') || '|' || COALESCE(carrier_id::text, '') || '|' || COALESCE(cohort_month::text, '') || '|' || $4,
                            CURRENT_DATE, $1, $2, $3, scope_type,
                            organization_id, target_user_id, carrier_id, cohort_month,
                            $4, val, $5, NULL,
                            $6, 'Metric value ' || val || ' triggered threshold \${rule.threshold_value}.', 'OPEN'
                        FROM src
                        WHERE val \${sqlOp} $5::numeric
                        ON CONFLICT (dedupe_key)
                        DO UPDATE SET 
                            metric_value = EXCLUDED.metric_value,
                            comparison_value = EXCLUDED.comparison_value,
                            snapshot_date = EXCLUDED.snapshot_date,
                            updated_at = NOW()
                    \`;
                    await client.query(query, [
                        snapshotDate, rule.rule_key, rule.severity, rule.metric_name, rule.threshold_value,
                        \`\${metric} is \${rule.operator} \${rule.threshold_value}\`, rule.id
                    ]);
                }
            }
            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            console.error('Failed to generate alerts', e);
        } finally {
            client.release();
        }
    }
`;

code = code.replace(/public static async generateAlertsForSnapshot[\s\S]*?private static async insertAlert[^\n]*/, newMethod.trim() + '\n\n    // private static async insertAlert');
// wait, the method ends before `public static async getOpenAlertsForUser`. I should replace from `public static async generateAlertsForSnapshot` to just before `public static async getOpenAlertsForUser`

const regex = /public static async generateAlertsForSnapshot[\s\S]*?public static async getOpenAlertsForUser/;
code = code.replace(regex, newMethod.trim() + '\n\n    public static async getOpenAlertsForUser');

// Also update `updateAlertStatus`
const updateAlertStatusRegex = /UPDATE book_intelligence_alerts[\s\S]*?RETURNING \*/;
code = code.replace(updateAlertStatusRegex, `UPDATE book_intelligence_alerts
            SET status = $1,
                updated_at = NOW(),
                acknowledged_at = CASE WHEN $1 = 'ACKNOWLEDGED' THEN NOW() ELSE acknowledged_at END,
                acknowledged_by_user_id = CASE WHEN $1 = 'ACKNOWLEDGED' THEN $2 ELSE acknowledged_by_user_id END,
                resolved_at = CASE WHEN $1 = 'RESOLVED' THEN NOW() ELSE resolved_at END,
                resolved_by_user_id = CASE WHEN $1 = 'RESOLVED' THEN $2 ELSE resolved_by_user_id END,
                dismissed_at = CASE WHEN $1 = 'DISMISSED' THEN NOW() ELSE dismissed_at END,
                dismissed_by_user_id = CASE WHEN $1 = 'DISMISSED' THEN $2 ELSE dismissed_by_user_id END
            WHERE id = $3
            RETURNING *`);

fs.writeFileSync(file, code);
