import { pool } from './lib/db/pool';
async function run() {
    try {
        const { rows } = await pool.query("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'policies' AND column_name = 'issued_product_variant';");
        console.log('policies.issued_product_variant:', rows);
        
        const comms = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'policy_commissions' AND column_name = 'review_reason';");
        console.log('policy_commissions.review_reason:', comms.rows);
    } catch (e) {
        console.error(e);
    } finally {
        pool.end();
    }
}
run();
