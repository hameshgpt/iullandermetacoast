import { config } from 'dotenv';
config({ path: '.env.local' });
import { pool } from './lib/db/pool';

async function run() {
  const client = await pool.connect();
  try {
     const { rows: tables } = await client.query(`
        SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'
     `);
     console.log("Tables:", tables.map(t => t.table_name).filter(n => n.includes('log') || n.includes('webhook') || n.includes('audit')));
     
     // Check audit_logs
     const { rows: actions } = await client.query(`
        SELECT DISTINCT action FROM audit_logs
     `);
     console.log("Audit log actions:", actions.map(r => r.action));
     
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    process.exit(0);
  }
}
run();
