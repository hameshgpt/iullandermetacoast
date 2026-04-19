import { pool } from './lib/db/pool';
import { fetchInterceptReport } from './lib/repositories/intercept.repo';

async function run() {
    const client = await pool.connect();
    try {
        console.log("Running fetchInterceptReport...");
        const res = await fetchInterceptReport(client, {});
        console.log("Success! Totals:", res.totals);
    } catch (e) {
        console.error("SQL Error =>", e);
    } finally {
        client.release();
    }
}
run();
