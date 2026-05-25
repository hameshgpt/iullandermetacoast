/**
 * Compensation Engine Verification Script
 * Tests the engine logic directly against the seeded production data.
 * 
 * Run: node scripts/verify-compensation.js
 */
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL env var required'); process.exit(1); }

const DATABASE_URL = process.env.DATABASE_URL;
const pool = new Pool({ connectionString: DATABASE_URL, ssl: { rejectUnauthorized: false } });

const AGENT_COMMISSION_PERCENT = 35;
const AGENT_ADVANCE_MONTHS = 9;

async function verify() {
    const client = await pool.connect();
    try {
        // Set session for RLS bypass
        await client.query(`SELECT set_config('app.user_id', '00000000-0000-0000-0000-000000000000', true)`);
        await client.query(`SELECT set_config('app.role', 'ADMIN', true)`);

        console.log('═══════════════════════════════════════════');
        console.log('COMPENSATION ENGINE VERIFICATION');
        console.log('═══════════════════════════════════════════\n');

        // Test scenarios
        const scenarios = [
            { carrier: 'Americo', product: 'FINAL_EXPENSE', age: 55, term: null, variant: 'STANDARD', level: 100, premium: 1200, desc: 'Americo FE Standard, age 55, level 100' },
            { carrier: 'Americo', product: 'FINAL_EXPENSE', age: 70, term: null, variant: 'GRADED', level: 100, premium: 960, desc: 'Americo FE Graded, age 70, level 100' },
            { carrier: 'Corebridge', product: 'TERM', age: 35, term: 20, variant: null, level: 100, premium: 2400, desc: 'Corebridge Term 20yr, age 35, level 100' },
            { carrier: 'Corebridge', product: 'TERM', age: 50, term: 10, variant: null, level: 110, premium: 3600, desc: 'Corebridge Term 10yr, age 50, level 110' },
            { carrier: 'Mutual of Omaha', product: 'FINAL_EXPENSE', age: 80, term: null, variant: 'GUARANTEED_ISSUE', level: 100, premium: 600, desc: 'MoO FE GI, age 80, level 100' },
            { carrier: 'NLG', product: 'IUL', age: 40, term: null, variant: 'STANDARD', level: 100, premium: 6000, desc: 'NLG IUL Standard, age 40, level 100' },
            { carrier: 'Transamerica', product: 'WHOLE_LIFE', age: 60, term: null, variant: 'STANDARD', level: 90, premium: 1800, desc: 'Transamerica WL, age 60, level 90' },
            // Edge case: invalid combo
            { carrier: 'Ethos', product: 'ANNUITY', age: 45, term: null, variant: null, level: 100, premium: 5000, desc: 'EDGE: Ethos Annuity (no mapping exists)' },
        ];

        let passed = 0;
        let failed = 0;

        for (const scenario of scenarios) {
            console.log(`\n── TEST: ${scenario.desc} ──`);
            
            // Step 1: Find carrier
            const { rows: carrierRows } = await client.query(
                `SELECT id FROM carriers WHERE name = $1`, [scenario.carrier]
            );
            if (carrierRows.length === 0) {
                console.log(`  ❌ CARRIER NOT FOUND: ${scenario.carrier}`);
                failed++;
                continue;
            }
            const carrierId = carrierRows[0].id;

            // Step 2: Find mapping
            const { rows: mappingRows } = await client.query(
                `SELECT id, schedule_product_code FROM carrier_product_mappings WHERE carrier_id = $1 AND crm_product_type = $2`,
                [carrierId, scenario.product]
            );

            if (mappingRows.length === 0) {
                if (scenario.desc.startsWith('EDGE:')) {
                    console.log(`  ✅ CORRECTLY: No mapping found → would set NEEDS_REVIEW`);
                    passed++;
                } else {
                    console.log(`  ❌ MAPPING NOT FOUND`);
                    failed++;
                }
                continue;
            }
            const mappingId = mappingRows[0].id;
            const productCode = mappingRows[0].schedule_product_code;

            // Step 3: Find schedule
            let conditions = ['carrier_product_mapping_id = $1', 'contract_level = $2'];
            let values = [mappingId, scenario.level];
            let idx = 3;

            if (scenario.age !== null) {
                conditions.push(`min_age <= $${idx} AND max_age >= $${idx}`);
                values.push(scenario.age);
                idx++;
            }

            if (scenario.term !== null) {
                conditions.push(`term_years = $${idx}`);
                values.push(scenario.term);
                idx++;
            } else {
                conditions.push(`term_years IS NULL`);
            }

            if (scenario.variant !== null) {
                conditions.push(`product_variant = $${idx}`);
                values.push(scenario.variant);
                idx++;
            } else {
                conditions.push(`product_variant IS NULL`);
            }

            const { rows: schedRows } = await client.query(
                `SELECT id, agency_comp_percent, advance_months FROM compensation_schedules WHERE ${conditions.join(' AND ')}`,
                values
            );

            if (schedRows.length === 0) {
                console.log(`  ❌ NO SCHEDULE MATCH for ${productCode} level=${scenario.level} age=${scenario.age}`);
                failed++;
                continue;
            }
            if (schedRows.length > 1) {
                console.log(`  ❌ AMBIGUOUS: ${schedRows.length} matches → would set NEEDS_REVIEW`);
                failed++;
                continue;
            }

            const sched = schedRows[0];
            const agencyCompPercent = Number(sched.agency_comp_percent);
            const agencyGross = Math.round(scenario.premium * (agencyCompPercent / 100) * 100) / 100;
            const agentPayout = Math.round(scenario.premium * (AGENT_COMMISSION_PERCENT / 100) * (AGENT_ADVANCE_MONTHS / 12) * 100) / 100;
            const netSpread = Math.round((agencyGross - agentPayout) * 100) / 100;

            console.log(`  ✅ MATCH: schedule_id=${sched.id.substring(0, 8)}...`);
            console.log(`     Agency Comp %:      ${agencyCompPercent}%`);
            console.log(`     Annual Premium:     $${scenario.premium.toFixed(2)}`);
            console.log(`     Agency Gross:       $${agencyGross.toFixed(2)}`);
            console.log(`     Agent Payout (35%×9mo): $${agentPayout.toFixed(2)}`);
            console.log(`     Net Override/Spread:    $${netSpread.toFixed(2)}`);
            passed++;
        }

        console.log('\n═══════════════════════════════════════════');
        console.log(`RESULTS: ${passed} passed, ${failed} failed out of ${scenarios.length} scenarios`);
        console.log('═══════════════════════════════════════════');

        // Validate total data integrity
        const { rows: totalCarriers } = await client.query(`SELECT COUNT(*)::int as c FROM carriers WHERE is_active = true`);
        const { rows: totalMappings } = await client.query(`SELECT COUNT(*)::int as c FROM carrier_product_mappings`);
        const { rows: totalSchedules } = await client.query(`SELECT COUNT(*)::int as c FROM compensation_schedules`);
        
        console.log(`\nDATA INTEGRITY:`);
        console.log(`  Active Carriers:     ${totalCarriers[0].c}`);
        console.log(`  Product Mappings:    ${totalMappings[0].c}`);
        console.log(`  Schedule Records:    ${totalSchedules[0].c}`);

    } finally {
        client.release();
        pool.end();
    }
}

verify().catch(e => { console.error(e); process.exit(1); });
