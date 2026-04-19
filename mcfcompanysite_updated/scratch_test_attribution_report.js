const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });
// Since this is TypeScript inside a Node script, I will just query using the exact SQL string from the repo file.

async function run() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    const q = `
        WITH lead_cohort AS (
            SELECT 
                l.id AS lead_id,
                COALESCE(l.utm_campaign, 'Organic') AS campaign,
                (
                    SELECT a.existing_carrier_name 
                    FROM applications a 
                    JOIN clients c ON a.client_id = c.id 
                    WHERE c.source_lead_id = l.id 
                    ORDER BY a.created_at ASC LIMIT 1
                ) AS previous_carrier,
                l.created_at AS lead_date,
                CASE WHEN l.status IN ('IN_CONVERSATION', 'QUOTED', 'REVIEW_COMPLETED', 'CLOSED') OR l.disposition IS NOT NULL THEN 1 ELSE 0 END as is_contacted,
                CASE WHEN l.status IN ('QUOTED', 'REVIEW_COMPLETED', 'CLOSED') THEN 1 ELSE 0 END as is_appointed
            FROM leads l
        ),
        app_aggregates AS (
            SELECT 
                c.source_lead_id AS lead_id,
                COUNT(DISTINCT a.id) as total_quotes
            FROM applications a
            JOIN clients c ON a.client_id = c.id
            GROUP BY c.source_lead_id
        ),
        policy_aggregates AS (
            SELECT 
                c.source_lead_id AS lead_id,
                COUNT(DISTINCT p.id) as sold_count,
                COUNT(DISTINCT CASE WHEN p.status = 'IN_FORCE' THEN p.id END) as placed_count,
                SUM(p.annual_premium) as written_premium,
                SUM(CASE WHEN p.status = 'IN_FORCE' THEN p.annual_premium ELSE 0 END) as placed_premium
            FROM policies p
            JOIN applications a ON p.application_id = a.id
            JOIN clients c ON a.client_id = c.id
            GROUP BY c.source_lead_id
        )
        SELECT 
            COALESCE(lc.campaign, 'Organic') AS campaign,
            COUNT(lc.lead_id) AS leads_count,
            COALESCE(SUM(pa.written_premium), 0) AS written_premium
        FROM lead_cohort lc
        LEFT JOIN app_aggregates aa ON lc.lead_id = aa.lead_id
        LEFT JOIN policy_aggregates pa ON lc.lead_id = pa.lead_id
        GROUP BY 1
        ORDER BY written_premium DESC
        LIMIT 5;
    `;
    const res = await c.query(q);
    console.log("Groups:", res.rows);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await c.end();
  }
}

run();
