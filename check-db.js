require('dotenv').config({ path: '.env.local' });
const { Client } = require('pg');

async function check() {
    const conn = process.env.DATABASE_URL;
    const client = new Client({ connectionString: conn, ssl: { rejectUnauthorized: false } });
    await client.connect();
    try {
        const { rows } = await client.query(`
            SELECT table_name, column_name 
            FROM information_schema.columns 
            WHERE table_name = 'applications'
        `);
        console.log("Columns on applications:");
        rows.forEach(r => console.log(r.column_name));

        console.log("Testing exact dashboard query:");
        await client.query(`
        SELECT a.agent_id, u.first_name, u.last_name, SUM(a.annual_premium) as total 
        FROM dashboard_metrics a
        JOIN users u ON u.id = a.agent_id
        WHERE a.metric_type = 'commissioned'
        GROUP BY a.agent_id, u.first_name, u.last_name
        `);
        console.log("Dashboard query SUCCESS");
    } catch(e) {
        console.error("Query failed:", e.message);
    }
    await client.end();
}
check();
