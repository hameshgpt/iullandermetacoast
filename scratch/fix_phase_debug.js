const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // Get the exact Phase users showing in Internal Team
  const { rows: phaseInTeam } = await c.query(`
    SELECT u.id, u.first_name, u.last_name, u.is_test_data, 
           encode(u.first_name::bytea, 'hex') as fn_hex,
           LENGTH(u.first_name) as fn_len
    FROM users u
    JOIN organization_memberships om ON om.user_id=u.id AND om.is_primary=true
    WHERE om.organization_id = '8346c555-91c2-44f9-b5af-806d84be990a'
    AND om.is_active=true AND (u.is_test_data IS NULL OR u.is_test_data=false)
    AND (u.first_name LIKE '%Phase%' OR u.last_name LIKE '%Phase%')
  `);
  console.log('Phase users in team:', phaseInTeam.length);
  phaseInTeam.forEach(p => {
    console.log('  id=' + p.id + ' fn=' + JSON.stringify(p.first_name) + ' ln=' + JSON.stringify(p.last_name) + ' hex=' + p.fn_hex + ' len=' + p.fn_len + ' is_test=' + p.is_test_data);
  });

  // Try broader match
  const { rows: allPhase } = await c.query("SELECT id, first_name, last_name, is_test_data FROM users WHERE first_name LIKE '%Phase%' AND is_test_data IS NOT true LIMIT 10");
  console.log('\nAll Phase users not flagged:', allPhase.length);
  allPhase.forEach(p => console.log('  id=' + p.id + ' fn=' + JSON.stringify(p.first_name) + ' hex=' + Buffer.from(p.first_name).toString('hex')));

  if (allPhase.length > 0) {
    // Flag them using LIKE
    const { rowCount } = await c.query("UPDATE users SET is_test_data=true, test_archived_at=NOW() WHERE first_name LIKE '%Phase%' AND is_test_data IS NOT true");
    console.log('Flagged with LIKE:', rowCount);
  }

  // Re-verify
  const { rows: verify } = await c.query(`
    SELECT u.first_name, u.last_name, u.login_status FROM users u
    JOIN organization_memberships om ON om.user_id=u.id AND om.is_primary=true
    WHERE om.organization_id IN ('11111111-1111-1111-1111-111111111111', '8346c555-91c2-44f9-b5af-806d84be990a')
    AND om.is_active=true AND (u.is_test_data IS NULL OR u.is_test_data=false)
    ORDER BY u.last_name, u.first_name
  `);
  console.log('\nTeam after fix: ' + verify.length + ' members');
  verify.forEach(v => console.log('  ' + v.first_name + ' ' + v.last_name + ' [' + v.login_status + ']'));

  await c.end();
})();
