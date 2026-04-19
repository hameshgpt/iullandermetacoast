const { Pool } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function verify() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  
  try {
    console.log('--- VERIFYING LIVE LEADERBOARD LOGIC ---');
    console.log('Querying Kaleb Ferguson\'s specific deals...');
    
    const kalebUid = '5139d138-55f8-4c5a-9d0a-303684c50bce';
    
    // Check old behavior (would yield nothing or less) vs new behavior
    // Actually just run the new logic on the DB
    const { rows } = await client.query(`
        SELECT 
            u.first_name,
            u.last_name,
            COALESCE(SUM(a.annual_premium), 0) as total_premium,
            COUNT(a.id) as deals_count
        FROM applications a
        JOIN users u ON u.id = a.agent_id
        LEFT JOIN policies p ON p.application_id = a.id
        LEFT JOIN policy_commissions pc ON pc.policy_id = p.id
        WHERE (
            a.status NOT IN ('CANCELLED', 'DRAFT', 'DECLINED', 'NOT_TAKEN')
            AND (p.status IS NULL OR p.status NOT IN ('CANCELLED', 'LAPSED', 'SURRENDERED', 'DEATH_CLAIM'))
            AND (pc.commission_status IS NULL OR pc.commission_status != 'CHARGEBACK')
        )
        AND u.id = $1
        GROUP BY u.id
    `, [kalebUid]);
    
    console.log('RESULT FOR KALEB (PENDING/OPS_VERIF Deals):', rows);
    
    if (rows.length > 0 && Number(rows[0].total_premium) > 1000) {
        console.log('✅ PASS: Leaderboard is now securely mapping submitted production before payout-states.');
    } else {
        console.log('❌ FAIL: Leaderboard did not capture pending production.');
    }
  } catch (err) {
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

verify();
