require('dotenv').config({ path: '.env.production.local' });
const { Pool } = require('pg');

async function testPlaywrightAPI() {
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL, ssl: { rejectUnauthorized: false } });
    
    console.log("== 1. VALIDATING AGENT SCORE ==");
    let { rows: agents } = await pool.query(`SELECT agent_id, COUNT(id) as placed_deals, SUM(annual_premium) as placed_premium FROM policies WHERE status='ACTIVE' GROUP BY agent_id LIMIT 1;`);
    console.log(agents[0]);

    console.log("\n== 2. VALIDATING LEAD SOURCE ROLLUP ==");
    let { rows: sources } = await pool.query(`SELECT COALESCE(lead_source, 'OTHER') as src, COUNT(id) as deals FROM applications GROUP BY COALESCE(lead_source, 'OTHER') LIMIT 2;`);
    console.log(sources);

    console.log("\n== 3. VALIDATING RECRUITER ROLLUP ==");
    let { rows: recruiters } = await pool.query(`SELECT assigned_recruiter_id, COUNT(id) as assigned, COUNT(id) FILTER (WHERE status='HIRED') as hired FROM recruiting_candidates GROUP BY assigned_recruiter_id LIMIT 1;`);
    console.log(recruiters[0]);

    await pool.end();
}
testPlaywrightAPI();
