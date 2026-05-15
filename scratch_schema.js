const { pool } = require('./lib/db/pool');

async function main() {
    const client = await pool.connect();
    try {
        const getCols = async (table) => {
            const res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1", [table]);
            return res.rows.map(r => r.column_name).join(', ');
        }
        console.log('policies:', await getCols('policies'));
        console.log('policy_commissions:', await getCols('policy_commissions'));
        console.log('chargeback_cases:', await getCols('chargeback_cases'));
        console.log('chargeback_entries:', await getCols('chargeback_entries'));
        console.log('spend_allocations:', await getCols('spend_allocations'));
    } finally {
        client.release();
        await pool.end();
    }
}
main();
