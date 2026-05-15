import { BookIntelligenceAlertsService } from './lib/services/book-intelligence-alerts.service';
import { BookValueIntelligenceService } from './lib/services/book-value-intelligence.service';
import { pool } from './lib/db/pool';

async function verify() {
    console.log("--- Initializing DB State ---");
    
    // Clear alerts for a clean test
    await pool.query('DELETE FROM book_intelligence_alerts');
    await pool.query("DELETE FROM book_alert_rules WHERE rule_key LIKE 'test_%'");

    // Fetch existing users and orgs for RBAC
    const usersRes = await pool.query(`
        SELECT u.id, u.role, om.organization_id 
        FROM users u 
        JOIN organization_memberships om ON u.id = om.user_id 
        WHERE u.role IN ('MANAGER', 'AGENT') 
        LIMIT 10
    `);
    const users = usersRes.rows;
    const manager = users.find(u => u.role === 'MANAGER');
    const orgId = manager?.organization_id;

    if (!manager) {
        console.error("Needs a manager in the DB for RBAC testing.");
        process.exit(1);
    }

    // Set up a downline agent for the manager
    const downlineAgentRes = await pool.query(`
        SELECT m.id 
        FROM users m 
        JOIN organization_memberships om ON om.user_id = m.id AND om.organization_id = $1
        WHERE m.manager_id = $2 AND m.role = 'AGENT' LIMIT 1
    `, [orgId, manager.id]);
    
    const downlineAgentId = downlineAgentRes.rows[0]?.id;

    // Set up a non-downline agent in the SAME org
    const nonDownlineAgentRes = await pool.query(`
        SELECT m.id 
        FROM users m 
        JOIN organization_memberships om ON om.user_id = m.id AND om.organization_id = $1
        WHERE m.manager_id != $2 AND m.role = 'AGENT' LIMIT 1
    `, [orgId, manager.id]);

    const nonDownlineAgentId = nonDownlineAgentRes.rows[0]?.id;

    if (!downlineAgentId || !nonDownlineAgentId) {
        console.log("WARNING: Cannot fully verify downline vs non-downline due to lack of dummy data shapes, but will proceed.");
    }

    // Insert test rules
    await pool.query(`
        INSERT INTO book_alert_rules (
            rule_key, scope_type, severity, metric_name, operator, threshold_value, lookback_days, is_enabled, metadata
        ) VALUES 
        ('test_invalid_source', 'GLOBAL', 'WARNING', 'fake_metric', 'GT', 10, 1, true, '{"source": "fake_table"}'::jsonb),
        ('test_invalid_metric', 'GLOBAL', 'WARNING', 'fake_metric', 'GT', 10, 1, true, '{"source": "book_value_snapshots"}'::jsonb),
        ('test_delta_rule', 'GLOBAL', 'WARNING', 'persistency_30', 'DELTA_DOWN', 5, 30, true, '{"source": "book_value_snapshots"}'::jsonb),
        ('test_absolute_rule', 'GLOBAL', 'WARNING', 'total_reversal_amount', 'GT', 5000, 1, true, '{"source": "book_value_snapshots"}'::jsonb)
        ON CONFLICT DO NOTHING
    `);

    // Ensure snapshots
    const todayStr = '2026-05-09';
    const pastStr = '2026-04-09';
    const missingHistoryStr = '2026-01-01';

    await pool.query(`
        INSERT INTO book_snapshot_runs (snapshot_date, triggered_by, status, started_at, completed_at, duration_ms, value_rows, cohort_rows, concentration_rows)
        VALUES ($1, 'MANUAL', 'SUCCESS', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days', 100, 10, 10, 10)
        ON CONFLICT DO NOTHING
    `, [pastStr]);

    await pool.query(`
        INSERT INTO book_snapshot_runs (snapshot_date, triggered_by, status, started_at, completed_at, duration_ms, value_rows, cohort_rows, concentration_rows)
        VALUES ($1, 'MANUAL', 'SUCCESS', NOW(), NOW(), 100, 10, 10, 10)
        ON CONFLICT DO NOTHING
    `, [todayStr]);

    await pool.query(`
        INSERT INTO book_value_snapshots (snapshot_date, scope_type, organization_id, persistency_30, total_reversal_amount)
        VALUES 
        ($1, 'GLOBAL', NULL, 90, 0),
        ($2, 'GLOBAL', NULL, 80, 6000)
        ON CONFLICT DO NOTHING
    `, [pastStr, todayStr]);

    console.log(`\n--- 1. Compile Check (Syntax Error Missing) ---`);
    console.log("If this script is running, the alert service successfully compiled without the markdown broken syntax.");

    console.log(`\n--- 2. Generating INITIAL alerts for ${todayStr} ---`);
    await BookIntelligenceAlertsService.generateAlertsForSnapshot(todayStr);

    const alertsAfterInitial = await pool.query("SELECT * FROM book_intelligence_alerts WHERE rule_key IN ('test_delta_rule', 'test_absolute_rule')");
    console.log(`Initial Valid Alerts Generated: ${alertsAfterInitial.rows.length} (Expected > 0)`);
    
    console.log(`\n--- 3. Testing Duplicate Generation (Idempotency) ---`);
    await BookIntelligenceAlertsService.generateAlertsForSnapshot(todayStr);
    const alertsAfterDup = await pool.query("SELECT * FROM book_intelligence_alerts WHERE rule_key IN ('test_delta_rule', 'test_absolute_rule')");
    console.log(`Alerts Generated after Duplicate Run: ${alertsAfterDup.rows.length} (Expected exact match: ${alertsAfterInitial.rows.length})`);

    console.log(`\n--- 4. Testing Lifecycle State Preservations ---`);
    if (alertsAfterInitial.rows.length >= 2) {
        // Manually set states
        const ackId = alertsAfterInitial.rows[0].id;
        const disId = alertsAfterInitial.rows[1].id;
        await pool.query(`UPDATE book_intelligence_alerts SET status = 'ACKNOWLEDGED' WHERE id = $1`, [ackId]);
        await pool.query(`UPDATE book_intelligence_alerts SET status = 'DISMISSED' WHERE id = $1`, [disId]);

        // Run generation again
        await BookIntelligenceAlertsService.generateAlertsForSnapshot(todayStr);
        
        const ackCheck = await pool.query(`SELECT status FROM book_intelligence_alerts WHERE id = $1`, [ackId]);
        const disCheck = await pool.query(`SELECT status FROM book_intelligence_alerts WHERE id = $1`, [disId]);
        
        console.log(`Acknowledged alert status: ${ackCheck.rows[0].status} (Expected: ACKNOWLEDGED)`);
        console.log(`Dismissed alert status: ${disCheck.rows[0].status} (Expected: DISMISSED)`);

        // Test auto-resolution when condition clears
        // We will insert a new snapshot where values do NOT violate rules
        const clearStr = '2026-05-10';
        await pool.query(`
            INSERT INTO book_value_snapshots (snapshot_date, scope_type, organization_id, persistency_30, total_reversal_amount)
            VALUES ($1, 'GLOBAL', NULL, 95, 0) ON CONFLICT DO NOTHING
        `, [clearStr]);
        
        await BookIntelligenceAlertsService.generateAlertsForSnapshot(clearStr);
        const resolvedCheck = await pool.query(`SELECT status FROM book_intelligence_alerts WHERE id = $1`, [ackId]);
        console.log(`Previously Acknowledged alert status after clearing: ${resolvedCheck.rows[0].status} (Expected: RESOLVED)`);

        // Test Re-opening
        await BookIntelligenceAlertsService.generateAlertsForSnapshot(todayStr); // revert to failing condition
        const reopenedCheck = await pool.query(`SELECT status FROM book_intelligence_alerts WHERE id = $1`, [ackId]);
        console.log(`Resolved alert status after condition returns: ${reopenedCheck.rows[0].status} (Expected: OPEN)`);
    }

    console.log(`\n--- 5. Testing Insufficient History Auto-Resolution ---`);
    const beforeHistoryCheck = await pool.query("SELECT id, status FROM book_intelligence_alerts WHERE status = 'OPEN' LIMIT 1");
    if (beforeHistoryCheck.rows.length > 0) {
        await BookIntelligenceAlertsService.generateAlertsForSnapshot(missingHistoryStr);
        const afterHistoryCheck = await pool.query("SELECT status FROM book_intelligence_alerts WHERE id = $1", [beforeHistoryCheck.rows[0].id]);
        console.log(`Status after insufficient history run: ${afterHistoryCheck.rows[0].status} (Expected: OPEN)`);
    }

    console.log(`\n--- 6. Running System Health Verification (All 4 Rules) ---`);
    await pool.query("UPDATE book_alert_rules SET is_enabled = true WHERE rule_key LIKE 'system_%'");
    
    // Clear out recent SUCCESS runs to trigger stale
    await pool.query("UPDATE book_snapshot_runs SET completed_at = NOW() - INTERVAL '30 days' WHERE status = 'SUCCESS'");

    const healthDate = '2026-05-11';
    await pool.query(`
        INSERT INTO book_snapshot_runs (snapshot_date, triggered_by, status, started_at, error_code)
        VALUES ($1, 'CRON', 'RUNNING', NOW() - INTERVAL '3 hours', 'TEST')
    `, [healthDate]);
    await pool.query(`
        INSERT INTO book_snapshot_runs (snapshot_date, triggered_by, status, started_at, completed_at, error_code)
        VALUES ($1, 'CRON', 'FAILED', NOW(), NOW(), 'TEST')
    `, [healthDate]);
    
    // Insert a run that has 0 rows and is old enough to be stale (or just leave it missing)
    await pool.query(`
        INSERT INTO book_snapshot_runs (snapshot_date, triggered_by, status, started_at, completed_at, duration_ms, value_rows, cohort_rows, concentration_rows)
        VALUES ($1, 'MANUAL', 'SUCCESS', NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days', 100, 0, 0, 0)
    `, [healthDate]);

    await BookIntelligenceAlertsService.generateSystemHealthAlerts(healthDate);
    const healthFires = await pool.query(`SELECT rule_key FROM book_intelligence_alerts WHERE rule_key LIKE 'system_%'`);
    const firedRules = healthFires.rows.map(r => r.rule_key);
    console.log(`System Health Alerts Generated:`);
    console.log(` - system_last_run_failed: ${firedRules.includes('system_last_run_failed') ? 'FIRED' : 'MISSING'}`);
    console.log(` - system_running_stuck: ${firedRules.includes('system_running_stuck') ? 'FIRED' : 'MISSING'}`);
    console.log(` - system_snapshot_stale: ${firedRules.includes('system_snapshot_stale') ? 'FIRED' : 'MISSING'}`);
    console.log(` - system_missing_table_rows: ${firedRules.includes('system_missing_table_rows') ? 'FIRED' : 'MISSING'}`);

    console.log(`\n--- 7. Validating RBAC (Manager CTE) ---`);
    if (downlineAgentId && nonDownlineAgentId) {
        // Insert dummy alerts for these agents
        await pool.query(`
            INSERT INTO book_intelligence_alerts (rule_id, rule_key, dedupe_key, alert_date, snapshot_date, alert_type, severity, scope_type, organization_id, target_user_id, status, metadata)
            VALUES 
            ((SELECT id FROM book_alert_rules LIMIT 1), 'test', 'dl_agent', NOW(), NOW(), 'test', 'WARNING', 'AGENT', $1, $2, 'OPEN', '{}'::jsonb),
            ((SELECT id FROM book_alert_rules LIMIT 1), 'test', 'ndl_agent', NOW(), NOW(), 'test', 'WARNING', 'AGENT', $1, $3, 'OPEN', '{}'::jsonb),
            ((SELECT id FROM book_alert_rules LIMIT 1), 'test', 'self_mgr', NOW(), NOW(), 'test', 'WARNING', 'MANAGER', $1, $4, 'OPEN', '{}'::jsonb)
        `, [orgId, downlineAgentId, nonDownlineAgentId, manager.id]);

        const managerAlerts = await BookIntelligenceAlertsService.getAlertsForUser(manager as any, 'MANAGER_DOWNLINE');
        const dlFound = managerAlerts.some(a => a.target_user_id === downlineAgentId);
        const ndlFound = managerAlerts.some(a => a.target_user_id === nonDownlineAgentId);
        const selfFound = managerAlerts.some(a => a.target_user_id === manager.id);

        console.log(`Manager saw own MANAGER alert: ${selfFound ? 'YES' : 'NO'}`);
        console.log(`Manager saw downline AGENT alert: ${dlFound ? 'YES' : 'NO'}`);
        console.log(`Manager saw non-downline AGENT alert: ${ndlFound ? 'YES' : 'NO'} (Expected: NO)`);

        try {
            const dlAlertId = managerAlerts.find(a => a.target_user_id === downlineAgentId)?.id;
            if (dlAlertId) await BookIntelligenceAlertsService.acknowledgeAlert(dlAlertId, manager as any);
            console.log("Manager successfully acknowledged downline alert.");
        } catch (e: any) {
            console.error("FAILED to acknowledge downline alert!");
        }

        try {
            const ndlAlertId = (await pool.query(`SELECT id FROM book_intelligence_alerts WHERE target_user_id = $1`, [nonDownlineAgentId])).rows[0].id;
            await BookIntelligenceAlertsService.acknowledgeAlert(ndlAlertId, manager as any);
            console.error("FAILED: Manager acknowledged non-downline alert!");
        } catch (e: any) {
            console.log("Manager correctly prevented from acknowledging non-downline alert.");
        }
    }

    console.log("\nVerification Complete.");
}

verify().catch(console.error).finally(() => process.exit());
