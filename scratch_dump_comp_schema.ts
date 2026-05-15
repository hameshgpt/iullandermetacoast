import { neon } from '@neondatabase/serverless';

const pool = neon(process.env.DATABASE_URL!);

async function run() {
    const tables = ['organization_contracts', 'organization_user_comp_rules', 'compensation_schedules'];
    
    for (const t of tables) {
        const cols = await pool(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = $1
        `, [t]);
        console.log(`--- ${t} ---`);
        for (const c of cols) {
            console.log(`  ${c.column_name}: ${c.data_type}`);
        }
    }
}

run().catch(console.error);
