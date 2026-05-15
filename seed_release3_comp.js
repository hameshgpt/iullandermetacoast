require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function runDryRun() {
    const client = await pool.connect();
    try {
        console.log("=== Phase 10A: Compensation Auto-Migration Dry-Run ===");
        
        // 1. Fetch legacy schedules
        const { rows: mappings } = await client.query(`
            SELECT c.carrier_id, c.crm_product_type as product_category, s.contract_level, s.agency_comp_percent as payout_percent
            FROM carrier_product_mappings c
            JOIN compensation_schedules s ON c.id = s.carrier_product_mapping_id
            WHERE s.effective_end_date IS NULL
        `);
        
        // Find MAX payout per carrier/product to set as the MASTER_AGENCY contract
        const contractTops = {};
        for (const m of mappings) {
            const key = `${m.carrier_id}::${m.product_category}`;
            if (!contractTops[key] || parseFloat(m.payout_percent) > contractTops[key]) {
                contractTops[key] = parseFloat(m.payout_percent);
            }
        }

        // 2. Fetch all active agents and their contract_levels
        const { rows: users } = await client.query(`
            SELECT u.id, u.first_name, u.last_name, u.role, u.contract_level, m.organization_id
            FROM users u
            JOIN organization_memberships m ON u.id = m.user_id
            WHERE u.is_active = true AND m.is_primary = true AND m.is_active = true
        `);

        const report = {
            metaCoastContracts: [],
            agentRules: [],
            unmappedOrphans: [],
            conflicts: []
        };

        // Determine MASTER_AGENCY id
        const { rows: masterOrgRows } = await client.query(`SELECT id FROM organizations WHERE org_type = 'MASTER_AGENCY' LIMIT 1`);
        const masterOrgId = masterOrgRows.length ? masterOrgRows[0].id : 'MISSING_MASTER_AGENCY';

        // 3. Map Contracts
        for (const [key, topPercent] of Object.entries(contractTops)) {
            const [carrier, prod] = key.split('::');
            report.metaCoastContracts.push({
                organization_id: masterOrgId,
                carrier_id: carrier,
                product_category: prod || 'ALL',
                top_contract_percent: topPercent,
                allowed_agency_retention_percent: 0 // Meta coast doesn't retain from itself
            });
        }

        // 4. Map Agent Rules
        for (const u of users) {
            if (!u.contract_level) continue;

            const agentMappings = mappings.filter(m => String(m.contract_level) === String(u.contract_level));
            if (agentMappings.length === 0) {
                report.unmappedOrphans.push({ user_id: u.id, name: `${u.first_name} ${u.last_name}`, contract_level: u.contract_level, reason: "No active schedules found for this level" });
                continue;
            }

            const ruleSets = new Set();
            for (const m of agentMappings) {
                const uniqueKey = `${m.carrier_id}::${m.product_category}::AGENT`;
                if (ruleSets.has(uniqueKey)) {
                    report.conflicts.push({
                        user_id: u.id,
                        conflict_key: uniqueKey,
                        reason: "Multiple rules mapped to the exact same granularity (likely age-banding overlap not natively supported yet)"
                    });
                } else {
                    ruleSets.add(uniqueKey);
                    report.agentRules.push({
                        organization_id: u.organization_id, // For v1, they map to their primary org (Meta Coast)
                        user_id: u.id,
                        carrier_id: m.carrier_id,
                        product_category: m.product_category || 'ALL',
                        payout_percent: m.payout_percent,
                        payout_role: 'AGENT'
                    });
                }
            }
        }

        fs.writeFileSync('phase_10A_dry_run_report.json', JSON.stringify(report, null, 2));
        
        console.log(`Report generated: phase_10A_dry_run_report.json`);
        console.log(`Mapped Master Contracts: ${report.metaCoastContracts.length}`);
        console.log(`Mapped Agent Rules: ${report.agentRules.length}`);
        console.log(`Unmapped Orphans: ${report.unmappedOrphans.length}`);
        console.log(`Conflicts/Overlaps: ${report.conflicts.length}`);

    } catch (e) {
        console.error("Dry Run Failed:", e);
    } finally {
        client.release();
        pool.end();
    }
}
runDryRun();
