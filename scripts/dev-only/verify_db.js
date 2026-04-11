const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function check() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });
    
    await client.connect();
    
    try {
        const resApps = await client.query("SELECT table_name FROM information_schema.tables WHERE table_name = 'applications';");
        console.log("APPLICATIONS TABLE EXTANT:", resApps.rowCount > 0);

        const resLeads = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'leads' AND column_name = 'assigned_agent_id';");
        console.log("LEADS.ASSIGNED_AGENT_ID EXTANT:", resLeads.rowCount > 0);
        
    } catch (e) {
        console.error("DB_ERR:", e);
    }
    
    await client.end();
}
check();
