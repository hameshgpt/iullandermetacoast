
filepath = '/Users/alexsiegel/mcfcompanysite/lib/services/book-intelligence-alerts.service.ts'
with open(filepath, 'r') as f:
    content = f.read()

# 1. Replace getOpenAlertsForUser with getAlertsForUser
old_get_alerts = """    public static async getOpenAlertsForUser(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY') {
        let conditions = [];
        let params: any[] = [];

        if (user.role === 'ADMIN' || user.role === 'OPS') {
            if (scopeType === 'GLOBAL') {
                conditions.push(`scope_type = 'GLOBAL'`);
            } else if (scopeType === 'ORG_DOWNLINE') {
                conditions.push(`scope_type = 'ORG'`);
            } else if (scopeType === 'MANAGER_DOWNLINE') {
                conditions.push(`scope_type = 'MANAGER'`);
            } else if (scopeType === 'SELF_ONLY') {
                conditions.push(`scope_type = 'AGENT'`);
            }
        } else if ((user.role as string) === 'AGENCY') {
            if (scopeType === 'ORG_DOWNLINE') {
                params.push(user.organization_id);
                conditions.push(`scope_type IN ('ORG', 'MANAGER', 'AGENT') AND organization_id = $1`);
            } else {
                return []; 
            }
        } else if (user.role === 'MANAGER') {
            if (scopeType === 'MANAGER_DOWNLINE') {
                params.push(user.id);
                params.push(user.organization_id);
                
                const query = `
                    ${MANAGER_DOWNLINE_CTE}
                    SELECT * FROM book_intelligence_alerts
                    WHERE status = 'OPEN' 
                    AND (
                        (scope_type = 'MANAGER' AND target_user_id = $1 AND organization_id = $2)
                        OR
                        (scope_type = 'AGENT' AND target_user_id IN (SELECT agent_id FROM manager_downline))
                    )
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
        }

        if (conditions.length === 0) return [];

        const query = `
            SELECT * FROM book_intelligence_alerts
            WHERE status = 'OPEN' AND ${conditions.join(' AND ')}
            ORDER BY 
                CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'WARNING' THEN 2 ELSE 3 END,
                created_at DESC
        `;
        
        const res = await pool.query(query, params);
        return res.rows;
    }"""

new_get_alerts = """    public static async getAlertsForUser(user: AppUser, scopeType: 'GLOBAL' | 'ORG_DOWNLINE' | 'MANAGER_DOWNLINE' | 'SELF_ONLY', filters: any = {}) {
        let conditions = [];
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
                // allow all, or specific scope if passed in filters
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
    }"""

content = content.replace(old_get_alerts, new_get_alerts)

# 2. Update acknowledgeAlert
old_ack = """        if (!authorized) throw new Error("Unauthorized to acknowledge this alert");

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
    }"""

new_ack = """        if (!authorized) throw new Error("Unauthorized to acknowledge this alert");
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
    }"""

content = content.replace(old_ack, new_ack)

# 3. Update dismissAlert
old_dismiss = """    public static async dismissAlert(alertId: string, user: AppUser) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            throw new Error("Only Admin/Ops can dismiss alerts");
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
    }"""

new_dismiss = """    public static async dismissAlert(alertId: string, user: AppUser) {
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
    }"""

content = content.replace(old_dismiss, new_dismiss)

# 4. Update resolveAlert
old_resolve = """    public static async resolveAlert(alertId: string, user: AppUser) {
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            throw new Error("Only Admin/Ops can manually resolve alerts");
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
    }"""

new_resolve = """    public static async resolveAlert(alertId: string, user: AppUser) {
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
    }"""

content = content.replace(old_resolve, new_resolve)

# 5. Append Rules Methods
rules_methods = """
    public static async getAlertRules() {
        const query = `SELECT * FROM book_alert_rules ORDER BY scope_type, alert_type, metric_name`;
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

        // Hard validate
        const isEnabled = typeof updates.is_enabled === 'boolean' ? updates.is_enabled : existing.is_enabled;
        const severity = ['INFO', 'WARNING', 'CRITICAL'].includes(updates.severity) ? updates.severity : existing.severity;
        const thresholdValue = (typeof updates.threshold_value === 'number' && Number.isFinite(updates.threshold_value)) 
            ? updates.threshold_value : existing.threshold_value;
        
        let lookbackDays = existing.lookback_days;
        if (typeof updates.lookback_days === 'number' && Number.isInteger(updates.lookback_days) && updates.lookback_days >= 1 && updates.lookback_days <= 365) {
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
"""

content = content.replace("}\n", "}\n" + rules_methods)
# Need to be careful because we might replace the wrong bracket.
# I will just write a specific replace for the end of the file.

content_without_end = content[:content.rfind('}')]
final_content = content_without_end + rules_methods

with open(filepath, 'w') as f:
    f.write(final_content)

print("Refactor complete.")
