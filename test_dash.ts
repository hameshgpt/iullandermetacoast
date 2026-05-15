import { getDashboardSummaryService } from './lib/services/dashboards.service';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

async function run() {
    const user = {
        id: 'aff86723-1bc5-4bad-b035-3ede40c79968', // any user id
        role: 'ADMIN',
        membership_role: null,
        organization_id: null
    };
    try {
        await getDashboardSummaryService(user as any, {});
        console.log("Success");
    } catch (e: any) {
        console.error("Error code:", e.code);
        console.error("Message:", e.message);
        console.error("Query:", e.query);
        console.error("Stack:", e.stack);
    }
    pool.end();
}
run();
