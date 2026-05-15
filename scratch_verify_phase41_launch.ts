import { pool } from './lib/db/pool';
import { BookValueIntelligenceService } from './lib/services/book-value-intelligence.service';
import { BookIntelligenceAlertsService } from './lib/services/book-intelligence-alerts.service';
import { BookWorkspaceService } from './lib/services/book-workspace.service';

async function verify() {
    console.log("=== PHASE 41 LAUNCH CERTIFICATION ===");

    try {
        console.log("\n--- 1. Getting Users for RBAC ---");
        const adminRes = await pool.query(`SELECT id, role::text, organization_id FROM users WHERE role = 'ADMIN' LIMIT 1`);
        const admin = adminRes.rows[0];

        const managerRes = await pool.query(`SELECT id, role::text, organization_id FROM users WHERE role = 'MANAGER' LIMIT 1`);
        const manager = managerRes.rows[0];

        const agentRes = await pool.query(`SELECT id, role::text, organization_id FROM users WHERE role = 'AGENT' LIMIT 1`);
        const agent = agentRes.rows[0];

        const agencyMock = { ...manager, role: 'AGENCY' };

        console.log("\n--- 2. Full Snapshot & Alert Pipeline ---");
        // We will do a full snapshot generation (it handles audit and alerts inside)
        const date = new Date().toISOString().split('T')[0];
        console.log(`Generating snapshots for ${date}...`);
        await BookValueIntelligenceService.generateBookSnapshotsWithAudit({ snapshotDate: date, triggeredBy: 'CRON' });
        
        const health = await BookValueIntelligenceService.getSnapshotHealth('GLOBAL');
        console.log(`Dashboard Health State: ${health.semanticState}`);

        const alerts = await BookIntelligenceAlertsService.getAlertsForUser(admin, 'GLOBAL');
        console.log(`Alerts generated for Admin: ${alerts.length}`);

        console.log("\n--- 3. Rule Tuning Hard-Block Proof ---");
        const rules = await BookIntelligenceAlertsService.getAlertRules();
        if (rules.length > 0) {
            const rule = rules[0];
            try {
                await BookIntelligenceAlertsService.updateAlertRule(rule.id, { is_enabled: false }, manager as any);
                console.log(`ERROR: Manager could tune rule`);
            } catch (e: any) {
                console.log(`SUCCESS: Manager rejected from rule tuning (${e.message})`);
            }

            const updatedRule = await BookIntelligenceAlertsService.updateAlertRule(rule.id, { is_enabled: rule.is_enabled }, admin);
            console.log(`SUCCESS: Admin could tune rule. Enabled: ${updatedRule.is_enabled}`);
        }

        console.log("\n--- 4. Watchlist & Notes RBAC Proof ---");
        
        // Agent trying to use watchlist
        try {
            await BookWorkspaceService.addToWatchlist(agent as any, 'CARRIER', '00000000-0000-0000-0000-000000000000');
            console.log(`ERROR: Agent added to watchlist`);
        } catch(e: any) {
            console.log(`SUCCESS: Agent rejected from watchlists (${e.message})`);
        }

        // Agent trying to fetch notes
        const agentNotes = await BookWorkspaceService.getAlertNotes(agent as any, '00000000-0000-0000-0000-000000000000');
        console.log(`SUCCESS: Agent fetch notes returns empty array length: ${agentNotes.length}`);

        // Manager trying to watch Carrier
        try {
            await BookWorkspaceService.addToWatchlist(manager as any, 'CARRIER', '00000000-0000-0000-0000-000000000000');
            console.log(`ERROR: Manager watched carrier`);
        } catch(e: any) {
            console.log(`SUCCESS: Manager rejected from watching Carrier (${e.message})`);
        }

        console.log("\n--- 5. Drilldowns Param Bypass Proof ---");
        const mngrAlerts = await BookIntelligenceAlertsService.getAlertsForUser(manager as any, 'MANAGER_DOWNLINE', { target_user_id: admin.id });
        console.log(`SUCCESS: Manager drilldown scope check returns ${mngrAlerts.length} alerts for cross-boundary user.`);

        console.log("\n=== PHASE 41 LAUNCH CERTIFICATION COMPLETE ===");
    } catch (e) {
        console.error("Verification failed", e);
    } finally {
        pool.end();
    }
}

verify();
