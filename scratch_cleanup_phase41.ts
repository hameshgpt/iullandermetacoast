import { pool } from './lib/db/pool';

async function cleanup() {
    console.log("=== PHASE 41 CLEANUP ===");

    try {
        console.log("Removing test decision notes...");
        await pool.query(`DELETE FROM book_decision_notes WHERE note LIKE '%test%' OR note LIKE '%Test%'`);

        console.log("Removing test watchlists...");
        await pool.query(`DELETE FROM book_watchlists WHERE metadata->>'name' LIKE '%test%' OR metadata->>'name' LIKE '%Test%'`);

        console.log("Removing test alerts...");
        // Actually, most alerts generated are real from snapshots based on rules. If any rules were "test_invalid_source", etc., they generated test alerts.
        await pool.query(`DELETE FROM book_intelligence_alerts WHERE rule_id IN (SELECT id FROM book_alert_rules WHERE rule_key LIKE '%test%')`);

        console.log("Removing test rules...");
        await pool.query(`DELETE FROM book_alert_rules WHERE rule_key LIKE '%test%'`);

        console.log("=== CLEANUP COMPLETE ===");
    } catch (e) {
        console.error("Cleanup failed", e);
    } finally {
        pool.end();
    }
}

cleanup();
