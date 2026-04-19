const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function analyze() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  
  try {
    const userRes = await client.query("SELECT id, first_name, last_name, email, role FROM users WHERE first_name ILIKE '%kaleb%' OR last_name ILIKE '%kaleb%'");
    console.log('USERS FOUND:', userRes.rows);
    
    if (userRes.rows.length === 0) {
      console.log('No user found matching Kaleb.');
      return;
    }
    
    const uid = userRes.rows[0].id;
    console.log(`\nAnalyzing for user ID: ${uid}`);
    
    const apps = await client.query('SELECT status, count(*) FROM applications WHERE agent_id=$1 OR sold_by_agent_id=$1 GROUP BY status', [uid]);
    console.log('APPLICATIONS:', apps.rows);
    
    const pols = await client.query('SELECT status, count(*) FROM policies WHERE agent_id=$1 OR sold_by_agent_id=$1 GROUP BY status', [uid]);
    console.log('POLICIES:', pols.rows);
    
    const coms = await client.query('SELECT commission_status, count(*) FROM policy_commissions WHERE agent_id=$1 GROUP BY commission_status', [uid]);
    console.log('COMMISSIONS:', coms.rows);

    const deals = await client.query(`
        SELECT 
            p.id as policy_id, p.status as policy_status, 
            pc.commission_status as commission_status 
        FROM policies p 
        LEFT JOIN policy_commissions pc ON pc.policy_id = p.id
        WHERE p.agent_id=$1 OR p.sold_by_agent_id=$1
        LIMIT 5;
    `, [uid]);
    console.log('SAMPLE POLICIES/DEALS:', deals.rows);
    
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

analyze();
