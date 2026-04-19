import { pool } from './lib/db/pool';
import { reconcileCompensationAgainstSchedule } from './lib/services/compensation.engine';

async function proof() {
  const client = await pool.connect();
  const recon = await reconcileCompensationAgainstSchedule(client, '9aa5215a-f3b9-40bc-944d-e1485320f337');
  console.log(JSON.stringify(recon, null, 2));
  client.release();
  process.exit(0);
}
proof();
