import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const DB = new Pool({ connectionString: process.env.DATABASE_URL });

async function check() {
    const clients = await DB.query(`SELECT id, first_name, last_name, created_at FROM clients WHERE first_name IN ('Pipe', 'Missing', 'Sold') ORDER BY created_at DESC`);
    console.log("Found Clients: ", clients.rows);

    for (const c of clients.rows) {
        const apps = await DB.query(`SELECT id, status FROM applications WHERE client_id = $1`, [c.id]);
        const pols = await DB.query(`SELECT id, status FROM policies WHERE client_id = $1`, [c.id]);
        console.log(`-- Client ${c.first_name}: Apps=${apps.rows.map(a=>a.status).join(',')}, Pols=${pols.rows.length}`);
    }
    await DB.end();
}

check().catch(console.error);
