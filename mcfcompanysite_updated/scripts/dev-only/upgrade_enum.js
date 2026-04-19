const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function upgradeEnum() {
    try {
        await pool.query(`ALTER TYPE product_type ADD VALUE IF NOT EXISTS 'GUARANTEED_ISSUE';`);
        console.log("Successfully appended GUARANTEED_ISSUE to the native Postgres ENUM schema.");
    } catch (err) {
        console.error("Enum upgrade failed:", err);
    } finally {
        await pool.end();
    }
}

upgradeEnum();
