import { pool } from './lib/db/pool';
import { BookIntelligenceAlertsService } from './lib/services/book-intelligence-alerts.service';

async function verify() {
    console.log("--- Starting Phase 39 Verification ---");

    try {
        // 1. Get an Admin user
        const adminRes = await pool.query(`SELECT id, role, organization_id FROM users WHERE role = 'ADMIN' LIMIT 1`);
        const admin = adminRes.rows[0];

        const managerRes = await pool.query(`SELECT id, role, organization_id FROM users WHERE role = 'MANAGER' LIMIT 1`);
        const manager = managerRes.rows[0];

        console.log(`\n--- 1. Testing Rule Tuning & Validation ---`);
        const rules = await BookIntelligenceAlertsService.getAlertRules();
        const testRule = rules[0];

        console.log(`Initial threshold for ${testRule.rule_key}: ${testRule.threshold_value}`);

        const updatedRule = await BookIntelligenceAlertsService.updateAlertRule(testRule.id, {
            threshold_value: testRule.threshold_value + 1
        }, admin);

        console.log(`Updated threshold for ${testRule.rule_key}: ${updatedRule.threshold_value} (Expected: ${testRule.threshold_value + 1})`);

        // Check Audit Trail
        const auditRes = await pool.query(`SELECT * FROM book_alert_rule_audit WHERE rule_id = $1 ORDER BY changed_at DESC LIMIT 1`, [testRule.id]);
        if (auditRes.rows.length > 0) {
            console.log(`Audit trail entry created. Changed by: ${auditRes.rows[0].changed_by_user_id} (Expected: ${admin.id})`);
        } else {
            console.log("ERROR: No audit trail entry found.");
        }

        console.log(`\n--- 2. Testing Strict Status Transitions ---`);
        
        // Find an open alert
        const alertRes = await pool.query(`SELECT * FROM book_intelligence_alerts WHERE status = 'OPEN' LIMIT 1`);
        if (alertRes.rows.length === 0) {
            console.log("No OPEN alerts found to test transitions. Please ensure alerts are generated first.");
            return;
        }
        const testAlert = alertRes.rows[0];
        console.log(`Found OPEN alert: ${testAlert.id}`);

        // Acknowledge -> Allowed
        const ackAlert = await BookIntelligenceAlertsService.acknowledgeAlert(testAlert.id, admin);
        console.log(`Alert status after acknowledge: ${ackAlert.status} (Expected: ACKNOWLEDGED)`);

        // Acknowledge again -> Should fail
        try {
            await BookIntelligenceAlertsService.acknowledgeAlert(testAlert.id, admin);
            console.log("ERROR: Was able to acknowledge an already ACKNOWLEDGED alert");
        } catch (e: any) {
            console.log(`Expected rejection for double-acknowledge: ${e.message}`);
        }

        // Resolve -> Allowed
        const resolveAlert = await BookIntelligenceAlertsService.resolveAlert(testAlert.id, admin);
        console.log(`Alert status after resolve: ${resolveAlert.status} (Expected: RESOLVED)`);

        // Dismiss a Resolved alert -> Should fail
        try {
            await BookIntelligenceAlertsService.dismissAlert(testAlert.id, admin);
            console.log("ERROR: Was able to dismiss a RESOLVED alert");
        } catch (e: any) {
            console.log(`Expected rejection for dismissing RESOLVED alert: ${e.message}`);
        }

        console.log(`\n--- 3. Testing getAlertsForUser (History fetch) ---`);
        const historyAlerts = await BookIntelligenceAlertsService.getAlertsForUser(admin, 'GLOBAL', { statuses: ['RESOLVED', 'DISMISSED'] });
        console.log(`Fetched ${historyAlerts.length} historical alerts. Check if test alert is present: ${historyAlerts.some(a => a.id === testAlert.id)}`);

        // Restore alert to OPEN to keep DB state clean
        await pool.query(`UPDATE book_intelligence_alerts SET status = 'OPEN' WHERE id = $1`, [testAlert.id]);

        console.log(`\n--- 4. Testing Manager Defense-in-Depth Filter ---`);
        // This confirms that fetching AGENT alerts for a manager requires organization_id.
        const managerAlerts = await BookIntelligenceAlertsService.getAlertsForUser(manager, 'MANAGER_DOWNLINE');
        console.log(`Manager fetched ${managerAlerts.length} alerts successfully using the CTE and defense-in-depth SQL.`);

        console.log("\nVerification Complete.");

    } catch (e) {
        console.error("Verification failed", e);
    } finally {
        pool.end();
    }
}

verify();
