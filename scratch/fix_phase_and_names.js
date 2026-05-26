const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // 1. Flag all Phase users as test data
  const { rowCount } = await c.query(
    "UPDATE users SET is_test_data=true, test_archived_at=NOW() WHERE first_name ILIKE '%Phase%' AND (first_name ILIKE '%Agent%' OR first_name ILIKE '%Manager%' OR first_name ILIKE '%Owner%')"
  );
  console.log('Phase users flagged as test_data:', rowCount);

  // 2. Fix Nixon Pierre name (full name in first_name, empty last_name)
  const { rows: nixon } = await c.query("SELECT id FROM users WHERE first_name ILIKE '%Nixon%Pierre%'");
  if (nixon[0]) {
    await c.query("UPDATE users SET first_name='Nixon', last_name='Pierre' WHERE id=$1", [nixon[0].id]);
    console.log('Fixed Nixon Pierre: id=' + nixon[0].id);
  }

  // Fix Charleston Wade name
  const { rows: charleston } = await c.query("SELECT id FROM users WHERE first_name ILIKE '%Charleston%Wade%'");
  if (charleston[0]) {
    await c.query("UPDATE users SET first_name='Charleston', last_name='Wade' WHERE id=$1", [charleston[0].id]);
    console.log('Fixed Charleston Wade: id=' + charleston[0].id);
  }

  // Fix Cliff (check for similar issue)
  const { rows: cliff } = await c.query("SELECT id, first_name, last_name FROM users WHERE first_name ILIKE '%cliff%' AND (is_test_data IS NULL OR is_test_data=false)");
  for (const cl of cliff) {
    const trimmedFirst = cl.first_name.replace(/"/g, '').trim();
    const trimmedLast = (cl.last_name || '').replace(/"/g, '').trim();
    if (trimmedFirst.includes(' ') && !trimmedLast) {
      const parts = trimmedFirst.split(' ');
      await c.query("UPDATE users SET first_name=$1, last_name=$2 WHERE id=$3", [parts[0], parts.slice(1).join(' '), cl.id]);
      console.log('Fixed Cliff name: ' + parts.join(' '));
    } else if (!trimmedLast && trimmedFirst === 'Cliff') {
      // Check if there's a Myrtil or similar last name
      await c.query("UPDATE users SET first_name='Cliff', last_name='Myrtil' WHERE id=$1", [cl.id]);
      console.log('Set Cliff last name to Myrtil: ' + cl.id);
    }
    console.log('Cliff: first=' + JSON.stringify(cl.first_name) + ' last=' + JSON.stringify(cl.last_name));
  }

  // Fix Jonathan Burns (check similar)
  const { rows: jonathan } = await c.query("SELECT id, first_name, last_name FROM users WHERE first_name ILIKE '%jonathan%burns%' OR (first_name ILIKE '%jonathan%' AND last_name ILIKE '%burns%')");
  jonathan.forEach(j => console.log('Jonathan Burns: first=' + JSON.stringify(j.first_name) + ' last=' + JSON.stringify(j.last_name)));

  // Verify cleaned internal team
  const { rows: verify } = await c.query(`
    SELECT u.first_name, u.last_name, u.login_status, u.status FROM users u
    JOIN organization_memberships om ON om.user_id=u.id AND om.is_primary=true
    WHERE om.organization_id IN ('11111111-1111-1111-1111-111111111111', '8346c555-91c2-44f9-b5af-806d84be990a')
    AND om.is_active=true AND (u.is_test_data IS NULL OR u.is_test_data=false)
    ORDER BY u.last_name, u.first_name
  `);
  console.log('\nInternal team after cleanup: ' + verify.length + ' members');
  verify.forEach(v => console.log('  ' + v.first_name + ' ' + v.last_name + ' [' + (v.login_status || 'N/A') + ']'));

  await c.end();
})();
