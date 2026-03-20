const { sql } = require('@vercel/postgres');

async function main() {
    try {
        const result = await sql.query('SELECT * FROM leads ORDER BY created_at DESC');
        console.log(JSON.stringify(result.rows, null, 2));
    } catch (err) {
        console.error('Error fetching leads:', err);
    }
}

main();
