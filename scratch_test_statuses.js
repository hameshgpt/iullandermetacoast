const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function verify() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  
  try {
    const apps = await client.query('SELECT DISTINCT status FROM applications');
    console.log('App Statuses:', apps.rows.map(r => r.status));
    
    const pols = await client.query('SELECT DISTINCT status FROM policies');
    console.log('Pol Statuses:', pols.rows.map(r => r.status));
    
    const coms = await client.query('SELECT DISTINCT commission_status FROM policy_commissions');
    console.log('Com Statuses:', coms.rows.map(r => r.commission_status));
    
    // Test the live leaderboard query to see if it even works right now 
    try {
        await client.query(`
            SELECT 
                u.id as agent_id,
                COALESCE(SUM(a.annual_premium), 0) as total_premium,
                COALESCE(SUM(pc.agent_commission_amount), 0) as total_commission
            FROM applications a
            JOIN users u ON u.id = a.agent_id
            LEFT JOIN policies p ON p.application_id = a.id
            LEFT JOIN policy_commissions pc ON pc.policy_id = p.id AND pc.commission_status != 'CHARGEBACK'
            GROUP BY u.id LIMIT 1;
        `);
        console.log('getLiveLeaderboard Query: SUCCESS');
    } catch (err) {
        console.log('getLiveLeaderboard Query: FAILED -', err.message);
    }
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

verify();
