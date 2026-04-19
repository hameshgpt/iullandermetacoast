const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    try {
        await pool.query(`UPDATE clients SET encrypted_dob = NULL, date_of_birth = '1980-01-01' WHERE id = (SELECT client_id FROM policies WHERE id = '9aa5215a-f3b9-40bc-944d-e1485320f337')`);
        console.log("Updated DOB.");
        process.exit(0);
    } catch(e) {
        console.error(e);
        process.exit(1);
    }
}
run();
