require('dotenv').config({ path: '.env.local' });
const { Pool } = require('pg');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function verify() {
    const client = await pool.connect();
    try {
        console.log("=== Release 2 Hard-Fail Verification ===");

        await client.query('BEGIN');

        // Setup Test Data
        const orgRes = await client.query(`SELECT id FROM organizations WHERE org_type='MASTER_AGENCY' LIMIT 1`);
        const orgId = orgRes.rows[0].id;
        
        const carrierRes = await client.query(`SELECT id FROM carriers LIMIT 1`);
        const carrierId = carrierRes.rows[0].id;

        const adminRes = await client.query(`SELECT id FROM users WHERE role IN ('ADMIN', 'OPS') LIMIT 1`);
        const agentRes = await client.query(`SELECT id FROM users WHERE role = 'AGENT' LIMIT 2`);
        const adminUser = adminRes.rows[0].id;
        const targetUser = agentRes.rows[0].id;
        const unauthUser = agentRes.rows[1].id;

        // Ensure targetUser is in the org
        await client.query(`
            INSERT INTO organization_memberships (organization_id, user_id, membership_role, is_primary, is_active)
            VALUES ($1, $2, 'ORG_AGENT', true, true) ON CONFLICT DO NOTHING
        `, [orgId, targetUser]);

        // Ensure unauthUser is an agent but NOT ORG_ADMIN
        await client.query(`
            INSERT INTO organization_memberships (organization_id, user_id, membership_role, is_primary, is_active)
            VALUES ($1, $2, 'ORG_AGENT', true, true) ON CONFLICT DO NOTHING
        `, [orgId, unauthUser]);

        // 1. Proof: No organization contract (Hard-Fail)
        try {
            await client.query('SAVEPOINT sp1');
            await client.query(`
                INSERT INTO organization_user_comp_rules 
                (organization_id, user_id, carrier_id, product_type, payout_percent, payout_role, contract_assignment_type, effective_start_date, created_by_user_id)
                VALUES ($1, $2, $3, 'TERM', 100, 'AGENT', 'INTERNAL_PAYOUT', CURRENT_DATE, $4)
            `, [orgId, targetUser, carrierId, adminUser]);
            console.error("FAIL: Allowed insert with NO org contract.");
            await client.query('ROLLBACK TO sp1');
        } catch (e) {
            await client.query('ROLLBACK TO sp1');
            console.log(`SUCCESS: Rejected missing org contract -> ${e.message}`);
        }

        // Setup Org Contract for remaining tests (Top 140%, Retention 10% -> Max 130%)
        const contractRes = await client.query(`
            INSERT INTO organization_contracts 
            (organization_id, carrier_id, product_type, top_contract_percent, allowed_agency_retention_percent, effective_start_date)
            VALUES ($1, $2, 'TERM', 140, 10, CURRENT_DATE)
            RETURNING id
        `, [orgId, carrierId]);

        // 2. Proof: Payout above effective cap
        try {
            await client.query('SAVEPOINT sp2');
            await client.query(`
                INSERT INTO organization_user_comp_rules 
                (organization_id, user_id, carrier_id, product_type, payout_percent, payout_role, contract_assignment_type, effective_start_date, created_by_user_id)
                VALUES ($1, $2, $3, 'TERM', 135, 'AGENT', 'INTERNAL_PAYOUT', CURRENT_DATE, $4)
            `, [orgId, targetUser, carrierId, adminUser]);
            console.error("FAIL: Allowed insert above effective cap (135 > 130).");
            await client.query('ROLLBACK TO sp2');
        } catch (e) {
            await client.query('ROLLBACK TO sp2');
            console.log(`SUCCESS: Rejected payout above effective cap -> ${e.message}`);
        }

        // 3. Proof: User outside organization
        try {
            await client.query('SAVEPOINT sp3');
            // Create a fake org
            const fakeOrg = await client.query(`INSERT INTO organizations (name, org_type) VALUES ('Fake', 'DOWNLINE_AGENCY') RETURNING id`);
            
            await client.query(`
                INSERT INTO organization_user_comp_rules 
                (organization_id, user_id, carrier_id, product_type, payout_percent, payout_role, contract_assignment_type, effective_start_date, created_by_user_id)
                VALUES ($1, $2, $3, 'TERM', 100, 'AGENT', 'INTERNAL_PAYOUT', CURRENT_DATE, $4)
            `, [fakeOrg.rows[0].id, targetUser, carrierId, adminUser]);
            console.error("FAIL: Allowed insert for user outside org.");
            await client.query('ROLLBACK TO sp3');
        } catch (e) {
            await client.query('ROLLBACK TO sp3');
            console.log(`SUCCESS: Rejected user outside org -> ${e.message}`);
        }

        // 4. Proof: Unauthorized creator
        try {
            await client.query('SAVEPOINT sp4');
            await client.query(`
                INSERT INTO organization_user_comp_rules 
                (organization_id, user_id, carrier_id, product_type, payout_percent, payout_role, contract_assignment_type, effective_start_date, created_by_user_id)
                VALUES ($1, $2, $3, 'TERM', 100, 'AGENT', 'INTERNAL_PAYOUT', CURRENT_DATE, $4)
            `, [orgId, targetUser, carrierId, unauthUser]);
            console.error("FAIL: Allowed unauthorized creator (ORG_AGENT).");
            await client.query('ROLLBACK TO sp4');
        } catch (e) {
            await client.query('ROLLBACK TO sp4');
            console.log(`SUCCESS: Rejected unauthorized creator -> ${e.message}`);
        }

        // 5. Proof: Overlapping effective dates
        try {
            await client.query('SAVEPOINT sp5');
            // Insert valid rule
            await client.query(`
                INSERT INTO organization_user_comp_rules 
                (organization_id, user_id, carrier_id, product_type, payout_percent, payout_role, contract_assignment_type, effective_start_date, created_by_user_id)
                VALUES ($1, $2, $3, 'TERM', 100, 'AGENT', 'INTERNAL_PAYOUT', CURRENT_DATE, $4)
            `, [orgId, targetUser, carrierId, adminUser]);

            // Try to insert overlapping
            await client.query(`
                INSERT INTO organization_user_comp_rules 
                (organization_id, user_id, carrier_id, product_type, payout_percent, payout_role, contract_assignment_type, effective_start_date, created_by_user_id)
                VALUES ($1, $2, $3, 'TERM', 110, 'AGENT', 'INTERNAL_PAYOUT', CURRENT_DATE, $4)
            `, [orgId, targetUser, carrierId, adminUser]);
            console.error("FAIL: Allowed overlapping date ranges.");
            await client.query('ROLLBACK TO sp5');
        } catch (e) {
            await client.query('ROLLBACK TO sp5');
            console.log(`SUCCESS: Rejected overlapping dates -> ${e.message}`);
        }

        await client.query('ROLLBACK');
        console.log("========================================");
    } catch(e) {
        console.error("VERIFICATION FAILED", e);
    } finally {
        client.release();
        process.exit(0);
    }
}
verify();
