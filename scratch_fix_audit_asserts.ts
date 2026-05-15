import fs from 'fs';
let content = fs.readFileSync('scripts/generate_phase43_audit_hardening.ts', 'utf8');

// 1. Update the org update query to set is_active = false
content = content.replace(
    /UPDATE organizations SET name = '\[DEACTIVATED\] ' \|\| name WHERE id = \$1/,
    `UPDATE organizations SET name = '[DEACTIVATED] ' || name, is_active = false WHERE id = $1`
);

// 2. Update the system_events select query to check entity_id against userIds
const oldQuery = `const sysEvents = await pool(\`SELECT * FROM system_events WHERE payload->>'organization_id' = $1 OR entity_id = $1::uuid OR actor_user_id IN ($2, $3, $4, $5, $6) ORDER BY created_at DESC LIMIT 50\`, [tempIds.org, tempIds.admin, tempIds.agency, tempIds.ops, tempIds.manager, tempIds.producer]);`;
const newQuery = `const sysEvents = await pool(\`SELECT * FROM system_events WHERE payload->>'organization_id' = $1 OR entity_id = $1::uuid OR entity_id IN ($2, $3, $4, $5, $6) OR actor_user_id IN ($2, $3, $4, $5, $6) ORDER BY created_at DESC LIMIT 50\`, [tempIds.org, tempIds.admin, tempIds.agency, tempIds.ops, tempIds.manager, tempIds.producer]);`;

content = content.replace(oldQuery, newQuery);

fs.writeFileSync('scripts/generate_phase43_audit_hardening.ts', content);
console.log('Fixed assertions.');
