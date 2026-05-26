require('dotenv').config({path:'.env.local'});
const { Client } = require('pg');
async function main() {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r1 = await c.query("SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = 'policy_commissions' ORDER BY ordinal_position");
  console.log('=== policy_commissions columns ===');
  r1.rows.forEach(r => console.log(r.column_name, '|', r.data_type, '|', r.is_nullable, '|', (r.column_default||'').substring(0,50)));
  const r2 = await c.query("SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'sold_import_rows' ORDER BY ordinal_position");
  console.log('\n=== sold_import_rows columns ===');
  r2.rows.forEach(r => console.log(r.column_name, '|', r.data_type, '|', r.is_nullable));
  const r3 = await c.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'policies' ORDER BY ordinal_position");
  console.log('\n=== policies columns ===');
  r3.rows.forEach(r => console.log(r.column_name, '|', r.data_type));
  // Sample data
  const r4 = await c.query("SELECT COUNT(*) as cnt FROM policy_commissions");
  console.log('\n=== policy_commissions count ===', r4.rows[0].cnt);
  const r5 = await c.query("SELECT COUNT(*) as cnt FROM sold_import_rows");
  console.log('=== sold_import_rows count ===', r5.rows[0].cnt);
  const r6 = await c.query("SELECT COUNT(*) as cnt FROM policies");
  console.log('=== policies count ===', r6.rows[0].cnt);
  // Sample sold_import_rows raw_row_json
  const r7 = await c.query("SELECT raw_row_json, target_policy_id, inferred_status FROM sold_import_rows LIMIT 3");
  console.log('\n=== Sample sold_import_rows ===');
  r7.rows.forEach(r => console.log(JSON.stringify(r)));
  // Sample policy_commissions
  const r8 = await c.query("SELECT id, policy_id, agent_id, commission_status, comp_status, is_test_data FROM policy_commissions LIMIT 5");
  console.log('\n=== Sample policy_commissions ===');
  r8.rows.forEach(r => console.log(JSON.stringify(r)));
  // Test policies
  const r9 = await c.query("SELECT id, policy_number, agent_id, is_test_data FROM policies WHERE policy_number = 'POL123' OR policy_number LIKE 'TEST-%' LIMIT 10");
  console.log('\n=== Test policies ===');
  r9.rows.forEach(r => console.log(JSON.stringify(r)));
  // Test users
  const r10 = await c.query("SELECT id, email, is_test_data FROM users WHERE is_test_data = true LIMIT 5");
  console.log('\n=== Test users ===');
  r10.rows.forEach(r => console.log(JSON.stringify(r)));
  // Check existing commission rows for test policies
  const r11 = await c.query("SELECT COUNT(*) as cnt FROM policy_commissions WHERE policy_id IN (SELECT id FROM policies WHERE policy_number = 'POL123' OR policy_number LIKE 'TEST-%')");
  console.log('\n=== Test commission rows (by policy) ===', r11.rows[0].cnt);
  const r12 = await c.query("SELECT COUNT(*) as cnt FROM policy_commissions WHERE agent_id IN (SELECT id FROM users WHERE is_test_data = true)");
  console.log('=== Test commission rows (by agent) ===', r12.rows[0].cnt);
  // Check non-test policies without commission rows
  const r13 = await c.query(`
    SELECT COUNT(*) as cnt FROM policies p
    WHERE (p.is_test_data IS NULL OR p.is_test_data = false)
    AND NOT EXISTS (SELECT 1 FROM policy_commissions pc WHERE pc.policy_id = p.id)
    AND EXISTS (SELECT 1 FROM sold_import_rows sir WHERE sir.target_policy_id = p.id)
  `);
  console.log('\n=== Non-test policies needing backfill ===', r13.rows[0].cnt);
  // Sample raw_row_json keys
  const r14 = await c.query("SELECT raw_row_json FROM sold_import_rows WHERE raw_row_json IS NOT NULL LIMIT 1");
  if (r14.rows.length > 0) {
    const json = typeof r14.rows[0].raw_row_json === 'string' ? JSON.parse(r14.rows[0].raw_row_json) : r14.rows[0].raw_row_json;
    console.log('\n=== raw_row_json keys ===', Object.keys(json));
    console.log('=== raw_row_json sample ===', JSON.stringify(json, null, 2));
  }
  // Policies with annual_premium
  const r15 = await c.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'policies' AND column_name LIKE '%premium%'");
  console.log('\n=== premium columns in policies ===');
  r15.rows.forEach(r => console.log(r.column_name));
  await c.end();
}
main().catch(e => { console.error(e); process.exit(1); });
