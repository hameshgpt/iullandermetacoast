import { getDashboardSummaryService } from './lib/services/dashboards.service';
import { pool } from './lib/db/pool';

async function test() {
    const user = { id: 'a2111baf-2eaa-4964-9dac-04a627b4f17c', role: 'ADMIN' as any, first_name: 'John', last_name: 'Doe' };
    try {
        const filters = { dateRange: 'mtd' };
        console.log("Calling getDashboardSummaryService...");
        const result = await getDashboardSummaryService(user, filters);
        console.log("SUCCESS!", Object.keys(result));
    } catch (e: any) {
        console.error("FATAL ERROR IN SERVICE:");
        console.error(e.message);
        console.error(e.stack);
    } finally {
        await pool.end();
    }
}
test().then(() => console.log('DONE')).catch(console.error);
