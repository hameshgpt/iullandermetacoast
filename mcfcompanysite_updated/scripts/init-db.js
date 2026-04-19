const { sql } = require('@vercel/postgres');
const fs = require('fs');

async function main() {
    try {
        const schema = fs.readFileSync('./db/schema.sql', 'utf8');

        // Split on semicolons to execute statements individually, as @vercel/postgres sometimes struggles with large blocks
        const statements = schema.split(';').filter(s => s.trim().length > 0);

        for (const stmt of statements) {
            console.log('Executing:', stmt.substring(0, 50) + '...');
            // sql tagged template is designed for param insertion. For raw schema execution, we use query()
            await sql.query(stmt + ';');
        }

        console.log('✅ Schema executed successfully!');
    } catch (err) {
        console.error('❌ Error executing schema:', err);
    }
}

main();
