import { pool } from './lib/db/pool';
import { BookIntelligenceAlertsService } from './lib/services/book-intelligence-alerts.service';

async function verify() {
    console.log("=== PHASE 39 FINAL PROOF RUN ===");

    try {
        console.log("\n--- 1. Migration Proof ---");
        const tableCheck = await pool.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'book_alert_rule_audit'
        `);
        console.log(`book_alert_rule_audit table exists: ${tableCheck.rows.length > 0}`);
        
        const indexCheck = await pool.query(`
            SELECT indexname 
            FROM pg_indexes 
            WHERE tablename = 'book_alert_rule_audit'
        `);
        console.log(`Indexes exist: ${indexCheck.rows.map(r => r.indexname).join(', ')}`);

        console.log("\n--- 2. Rule Tuning Proof ---");
        const adminRes = await pool.query(`SELECT id, role, organization_id FROM users WHERE role = 'ADMIN' LIMIT 1`);
        const admin = adminRes.rows[0];

        const rules = await BookIntelligenceAlertsService.getAlertRules();
        const testRule = rules.find((r: any) => r.rule_key === 'test_invalid_source') || rules[0];
        
        const originalThreshold = Number(testRule.threshold_value);
        console.log(`Original threshold: ${originalThreshold}`);

        const updatedRule = await BookIntelligenceAlertsService.updateAlertRule(testRule.id, {
            threshold_value: originalThreshold + 1,
            lookback_days: 15,
            severity: 'CRITICAL',
            is_enabled: false
        }, admin);

        console.log(`Updated values -> Threshold: ${updatedRule.threshold_value}, Lookback: ${updatedRule.lookback_days}, Severity: ${updatedRule.severity}, Enabled: ${updatedRule.is_enabled}`);
        
        const auditRes = await pool.query(`SELECT * FROM book_alert_rule_audit WHERE rule_id = $1 ORDER BY changed_at DESC LIMIT 1`, [testRule.id]);
        if (auditRes.rows.length > 0) {
            console.log(`Audit row inserted successfully.`);
            console.log(`Previous: ${JSON.stringify(auditRes.rows[0].previous_values)}`);
            console.log(`New: ${JSON.stringify(auditRes.rows[0].new_values)}`);
        } else {
            console.log(`ERROR: Audit row not found.`);
        }

        // Test invalid updates
        console.log(`Testing invalid lookback_days (400)...`);
        try {
            await BookIntelligenceAlertsService.updateAlertRule(testRule.id, { lookback_days: 400 }, admin);
            console.log(`ERROR: Invalid lookback was accepted.`);
        } catch (e: any) {
            console.log(`SUCCESS: Invalid lookback rejected (${e.message})`);
        }

        console.log(`\n--- 4. Alert Visibility Proof ---`);
        const managerRes = await pool.query(`SELECT id, role::text, organization_id FROM users WHERE role = 'MANAGER' LIMIT 1`);
        const agentRes = await pool.query(`SELECT id, role::text, organization_id FROM users WHERE role = 'AGENT' LIMIT 1`);
        
        const adminAlerts = await BookIntelligenceAlertsService.getAlertsForUser(admin, 'GLOBAL');
        console.log(`Admin sees ${adminAlerts.length} GLOBAL alerts`);

        if (managerRes.rows.length > 0) {
            const agencyMock = { ...managerRes.rows[0], role: 'AGENCY' };
            const agencyAlerts = await BookIntelligenceAlertsService.getAlertsForUser(agencyMock as any, 'ORG_DOWNLINE');
            console.log(`Agency sees ${agencyAlerts.length} ORG alerts. Checking if all belong to org... ${agencyAlerts.length === 0 || agencyAlerts.every(a => a.organization_id === agencyMock.organization_id)}`);
            
            const agencyGlobalAttempt = await BookIntelligenceAlertsService.getAlertsForUser(agencyMock as any, 'GLOBAL');
            console.log(`Agency attempt to fetch GLOBAL returns: ${agencyGlobalAttempt.length} alerts`);

            const managerAlerts = await BookIntelligenceAlertsService.getAlertsForUser(managerRes.rows[0], 'MANAGER_DOWNLINE');
            console.log(`Manager sees ${managerAlerts.length} MANAGER/AGENT alerts.`);
        }

        console.log(`\n--- 5. Status Transition Proof ---`);
        const openAlertRes = await pool.query(`SELECT * FROM book_intelligence_alerts WHERE status = 'OPEN' LIMIT 1`);
        if (openAlertRes.rows.length > 0) {
            const testAlert = openAlertRes.rows[0];
            
            // OPEN -> ACKNOWLEDGED
            const ackAlert = await BookIntelligenceAlertsService.acknowledgeAlert(testAlert.id, admin);
            console.log(`OPEN -> ACKNOWLEDGED successful. Status is now: ${ackAlert.status}`);

            // ACKNOWLEDGED -> DISMISSED
            const dismissAlert = await BookIntelligenceAlertsService.dismissAlert(testAlert.id, admin);
            console.log(`ACKNOWLEDGED -> DISMISSED successful. Status is now: ${dismissAlert.status}`);

            // DISMISSED -> RESOLVED (Should fail)
            try {
                await BookIntelligenceAlertsService.resolveAlert(testAlert.id, admin);
                console.log(`ERROR: Was able to resolve a dismissed alert`);
            } catch (e: any) {
                console.log(`SUCCESS: DISMISSED -> RESOLVED rejected (${e.message})`);
            }

            // Restore alert to OPEN
            await pool.query(`UPDATE book_intelligence_alerts SET status = 'OPEN' WHERE id = $1`, [testAlert.id]);
        } else {
            console.log(`No OPEN alerts found for transition tests.`);
        }

        // Restore rule to initial
        await pool.query(`UPDATE book_alert_rules SET threshold_value = $1, is_enabled = true WHERE id = $2`, [originalThreshold, testRule.id]);

        console.log("\n=== PROOF COMPLETE ===");

    } catch (e) {
        console.error("Verification failed", e);
    } finally {
        pool.end();
    }
}

verify();
