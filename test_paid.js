const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });
async function run() {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    await client.connect();
    try {
        await client.query(`SELECT 1 FROM policy_commissions WHERE commission_status = 'PAID' LIMIT 1`);
        console.log("commission_status worked!");
    } catch(e) { console.error("Error with commission_status:", e.message); }
    try {
        await client.query(`SELECT 1 FROM policy_commissions WHERE comp_status = 'PAID' LIMIT 1`);
        console.log("comp_status worked!");
    } catch(e) { console.error("Error with comp_status:", e.message); }
    try {
        await client.query(`SELECT paid_commission FROM policy_commissions LIMIT 1`);
        console.log("paid_commission worked!");
    } catch(e) { console.error("Error with paid_commission column:", e.message); }
    await client.end();
}
run();
