const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function run() {
    try {
        const { rows } = await pool.query(`
            SELECT table_name, column_name, data_type 
            FROM information_schema.columns 
            WHERE table_schema = 'public' 
            ORDER BY table_name, ordinal_position;
        `);
        
        const schema = {};
        for (const row of rows) {
            if (!schema[row.table_name]) schema[row.table_name] = [];
            schema[row.table_name].push(`${row.column_name} (${row.data_type})`);
        }
        
        console.log(JSON.stringify(schema, null, 2));
    } catch(e) {
        console.error(e);
    } finally {
        await pool.end();
    }
}
run();
