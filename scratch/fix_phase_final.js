const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });
const { Client } = require('pg');

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();

  // Flag Phase users
  const { rowCount } = await c.query(
    "UPDATE users SET is_test_data=true, test_archived_at=NOW() WHERE first_name IN ('Phase Owner','Phase Manager','Phase Agent')"
  );
  console.log('Phase users flagged:', rowCount);

  // Fix Jonathan Burns name
  const { rows: jb } = await c.query("SELECT id FROM users WHERE first_name LIKE '%Jonathan Burns%'");
  if (jb[0]) {
    await c.query('UPDATE users SET first_name=$1, last_name=$2 WHERE id=$3', ['Jonathan', 'Burns', jb[0].id]);
    console.log('Fixed Jonathan Burns: ' + jb[0].id);
  }

  // Verify cleaned team
  const { rows: verify } = await c.query(`
    SELECT u.first_name, u.last_name, u.login_status FROM users u
    JOIN organization_memberships om ON om.user_id=u.id AND om.is_primary=true
    WHERE om.organization_id IN ('11111111-1111-1111-1111-111111111111', '8346c555-91c2-44f9-b5af-806d84be990a')
    AND om.is_active=true AND (u.is_test_data IS NULL OR u.is_test_data=false)
    ORDER BY u.last_name, u.first_name
  `);
  console.log('\nTeam after cleanup: ' + verify.length + ' members');
  verify.forEach(v => console.log('  ' + v.first_name + ' ' + v.last_name + ' [' + v.login_status + ']'));

  await c.end();
})();
