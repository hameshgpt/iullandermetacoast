const { Client } = require('pg');
const dotenv = require('dotenv');

dotenv.config({ path: '.env.local' });

async function analyzeDetails() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  
  try {
    const uid = '5139d138-55f8-4c5a-9d0a-303684c50bce';
    const raw = await client.query(`
        SELECT 
            p.id as policy_id, 
            p.policy_number,
            p.status,
            p.annual_premium,
            cl.first_name as client_first_name,
            cl.last_name as client_last_name,
            pc.commission_status,
            pc.estimated_commission,
            p.created_at
        FROM policies p
        LEFT JOIN clients cl ON p.client_id = cl.id
        LEFT JOIN policy_commissions pc ON pc.policy_id = p.id
        WHERE p.agent_id=$1 OR p.sold_by_agent_id=$1
    `, [uid]);
    
    console.log(JSON.stringify(raw.rows, null, 2));
    
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

analyzeDetails();
