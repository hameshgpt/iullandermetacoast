const { Pool } = require('pg');
require('dotenv').config({ path: '.env.production.local' });

async function migrate() {
    const pool = new Pool({
        connectionString: process.env.POSTGRES_URL,
        ssl: { rejectUnauthorized: false }
    });

    try {
        console.log('--- COMPREHENSIVE SCHEMA PARITY MIGRATION v2 ---');
        
        // =================== CLIENTS ===================
        console.log('\n[clients] Patching...');
        await pool.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'ACTIVE'`);
        await pool.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS encrypted_dob TEXT`);
        await pool.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS address_line_1 TEXT`);
        await pool.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS address_line_2 TEXT`);
        await pool.query(`ALTER TABLE clients ADD COLUMN IF NOT EXISTS zip VARCHAR(20)`);
        console.log('✅ clients patched (status, encrypted_dob, address_line_1/2, zip)');

        // =================== POLICIES ===================
        console.log('\n[policies] Patching...');
        await pool.query(`ALTER TABLE policies ADD COLUMN IF NOT EXISTS face_amount NUMERIC`);
        await pool.query(`ALTER TABLE policies ADD COLUMN IF NOT EXISTS monthly_premium NUMERIC`);
        await pool.query(`ALTER TABLE policies ADD COLUMN IF NOT EXISTS annual_premium NUMERIC DEFAULT 0`);
        await pool.query(`ALTER TABLE policies ADD COLUMN IF NOT EXISTS placed_date DATE`);
        console.log('✅ policies patched (face_amount, monthly_premium, annual_premium, placed_date)');

        // =================== APPLICATIONS (verify completeness) ===================
        console.log('\n[applications] Verifying...');
        let appCols = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = 'applications'`);
        let appColNames = appCols.rows.map(r => r.column_name);
        console.log('Current columns:', appColNames.join(', '));
        
        const neededAppCols = [
            { name: 'face_amount', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS face_amount NUMERIC` },
            { name: 'monthly_premium', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS monthly_premium NUMERIC` },
            { name: 'annual_premium', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS annual_premium NUMERIC DEFAULT 0` },
            { name: 'payment_timing', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS payment_timing VARCHAR(20)` },
            { name: 'scheduled_draft_date', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS scheduled_draft_date DATE` },
            { name: 'submission_date', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS submission_date DATE` },
            { name: 'state_written', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS state_written VARCHAR(10)` },
            { name: 'referred_to_underwriting', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS referred_to_underwriting BOOLEAN DEFAULT FALSE` },
            { name: 'referred_to_underwriting_at', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS referred_to_underwriting_at TIMESTAMPTZ` },
            { name: 'existing_carrier_name', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_carrier_name TEXT` },
            { name: 'existing_face_amount', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_face_amount NUMERIC` },
            { name: 'existing_monthly_premium', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_monthly_premium NUMERIC` },
            { name: 'existing_annual_premium', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS existing_annual_premium NUMERIC` },
            { name: 'lead_source_id', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS lead_source_id UUID` },
            { name: 'product_type', sql: `ALTER TABLE applications ADD COLUMN IF NOT EXISTS product_type VARCHAR(50)` },
        ];
        for (const col of neededAppCols) {
            if (!appColNames.includes(col.name)) {
                await pool.query(col.sql);
                console.log(`  ✅ Added applications.${col.name}`);
            }
        }

        // =================== VERIFY ALL ===================
        console.log('\n--- POST-MIGRATION VERIFICATION ---');
        for (const table of ['clients', 'policies', 'applications']) {
            let cols = await pool.query(`SELECT column_name FROM information_schema.columns WHERE table_name = $1`, [table]);
            console.log(`\n[${table}] columns:`, cols.rows.map(r => r.column_name).join(', '));
        }

        console.log('\n--- MIGRATION v2 COMPLETE ---');
    } catch (e) {
        console.error('Fatal Migration Error:', e);
    } finally {
        await pool.end();
    }
}
migrate();
