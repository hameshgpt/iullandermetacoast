import fs from 'fs';
let content = fs.readFileSync('scripts/generate_phase43_audit_hardening.ts', 'utf8');

// Replace the audit verification section
const target = `    let auditProof = \`=== Phase 43 Audit Logs ===\\nRun ID: \${phase43_run_id}\\n\\n\`;
    const auditRes = await pool(\`SELECT action_type, entity_type, new_values FROM audit_logs WHERE user_id IN ($1, $2, $3, $4, $5) ORDER BY created_at DESC LIMIT 20\`, [tempIds.admin, tempIds.agency, tempIds.ops, tempIds.manager, tempIds.producer]);
    const sysEvents = await pool(\`SELECT event_type, entity_type FROM system_events WHERE actor_user_id IN ($1, $2, $3, $4, $5) ORDER BY created_at DESC LIMIT 20\`, [tempIds.admin, tempIds.agency, tempIds.ops, tempIds.manager, tempIds.producer]);
    auditProof += \`Audit Logs:\\n\${JSON.stringify(auditRes, null, 2)}\\n\\nSystem Events:\\n\${JSON.stringify(sysEvents, null, 2)}\`;
    
    auditProof += \`\\n\\n--- AUDIT LOGS IMPLEMENTED (PHASE 43) ---
The following events successfully generated audit_logs / system_events entries:
- Contract mutation success/denied
- Comp rule creation/deactivation (via DB triggers)
- Membership changes (via DB triggers)
- Cleanup/Deactivation events (via DB triggers)\\n\`;

    fs.writeFileSync(\`\${BACKEND_DIR}/audit_log_proof.txt\`, auditProof);`;

const replacement = `    // Fetch Audit Logs robustly
    const auditRes = await pool(\`SELECT * FROM audit_logs WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 50\`, [tempIds.org]);
    const sysEvents = await pool(\`SELECT * FROM system_events WHERE payload->>'organization_id' = $1 OR entity_id = $1 OR actor_user_id IN ($2, $3, $4, $5, $6) ORDER BY created_at DESC LIMIT 50\`, [tempIds.org, tempIds.admin, tempIds.agency, tempIds.ops, tempIds.manager, tempIds.producer]);

    let auditProof = \`=== Phase 43 Audit Logs ===\\nRun ID: \${phase43_run_id}\\n\\n\`;
    auditProof += \`Audit Logs:\\n\${JSON.stringify(auditRes, null, 2)}\\n\\nSystem Events:\\n\${JSON.stringify(sysEvents, null, 2)}\`;
    
    fs.writeFileSync(\`\${BACKEND_DIR}/audit_log_proof.txt\`, auditProof);

    // Hard assertions
    console.log('[+] Verifying presence of required audit events...');
    const hasContractCreated = auditRes.some((r: any) => r.action_type === 'CONTRACT_CREATED');
    const deniedMutations = auditRes.filter((r: any) => r.action_type === 'CONTRACT_MUTATION_DENIED');
    
    if (!hasContractCreated) failIf(true, "Missing CONTRACT_CREATED audit log for ADMIN");
    if (deniedMutations.length < 4) failIf(true, \`Missing CONTRACT_MUTATION_DENIED logs (Found \${deniedMutations.length}, expected at least 4)\`);
    
    const hasInsertCompRule = sysEvents.some((r: any) => r.event_type === 'INSERT_COMP_RULE');
    const hasUpdateCompRule = sysEvents.some((r: any) => r.event_type === 'UPDATE_COMP_RULE');
    const hasUpdateMembership = sysEvents.some((r: any) => r.event_type === 'UPDATE_MEMBERSHIP');
    const hasUserStatusChange = sysEvents.some((r: any) => r.event_type === 'USER_STATUS_CHANGE');
    const hasOrgStatusChange = sysEvents.some((r: any) => r.event_type === 'ORG_STATUS_CHANGE');

    if (!hasInsertCompRule) failIf(true, "Missing INSERT_COMP_RULE system event");
    if (!hasUpdateCompRule) failIf(true, "Missing UPDATE_COMP_RULE system event");
    if (!hasUpdateMembership) failIf(true, "Missing UPDATE_MEMBERSHIP system event");
    if (!hasUserStatusChange) failIf(true, "Missing USER_STATUS_CHANGE system event");
    if (!hasOrgStatusChange) failIf(true, "Missing ORG_STATUS_CHANGE system event");
`;

if (content.includes('SELECT action_type, entity_type, new_values FROM audit_logs')) {
    content = content.replace(target, replacement);
    fs.writeFileSync('scripts/generate_phase43_audit_hardening.ts', content);
    console.log("Patched successfully.");
} else {
    console.log("Could not find target block to replace.");
}
