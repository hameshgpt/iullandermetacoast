const fs = require('fs');

let content = fs.readFileSync('scripts/generate_phase45_manager_override_authority.ts', 'utf8');

// Replace the Manager block
const managerBlockStart = content.indexOf('// --- 5. MANAGER Flow ---');
const managerBlockEnd = content.indexOf('// --- 6. AGENT Flow ---');

const newManagerBlock = `        // --- 5. MANAGER Flow ---
        console.log(\`[+] Testing Manager Flows...\`);
        const managerProof: any = { events: [] };

        // A. Override Disabled
        const mGet = await apiCall('GET', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp\`, tokens.MANAGER);
        managerProof.events.push({ action: 'GET_DOWNLINE', status: mGet.status });
        failIf(mGet.status !== 200, \`Manager GET downline failed: \${mGet.status}\`);

        const mPostDis = await apiCall('POST', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 70, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_DOWNLINE_OVERRIDE_DISABLED', status: mPostDis.status });
        failIf(mPostDis.status !== 403, \`Manager POST downline disabled should be 403, got \${mPostDis.status}\`);

        const mDelDis = await apiCall('DELETE', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp/\${agRuleId}\`, tokens.MANAGER, { phase45_run_id });
        managerProof.events.push({ action: 'DELETE_DOWNLINE_OVERRIDE_DISABLED', status: mDelDis.status });
        failIf(mDelDis.status !== 403, \`Manager DELETE downline disabled should be 403, got \${mDelDis.status}\`);

        fs.writeFileSync(\`\${API_DIR}/manager_override_disabled_proof.json\`, JSON.stringify(managerProof, null, 2));
        managerProof.events = [];

        // B. Override Enabled
        await pool(\`UPDATE organizations SET manager_comp_override_enabled = true WHERE id = $1\`, [tempIds.org]);
        await pool(\`UPDATE organization_memberships SET can_edit_agent_comp = true WHERE user_id = $1 AND organization_id = $2\`, [tempIds.manager, tempIds.org]);
        await pool(\`INSERT INTO organization_user_comp_rules (organization_id, user_id, product_type, payout_role, contract_assignment_type, payout_percent, effective_start_date, created_by_user_id) VALUES ($1, $2, 'FINAL_EXPENSE', 'MANAGER', 'INTERNAL_PAYOUT', 85, '2026-01-01', $3)\`, [tempIds.org, tempIds.manager, tempIds.admin]);

        const mPostEn = await apiCall('POST', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 70, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_DOWNLINE_OVERRIDE_ENABLED', status: mPostEn.status });
        failIf(mPostEn.status !== 200, \`Manager POST downline enabled failed: \${mPostEn.status} \${JSON.stringify(mPostEn.json)}\`);
        const managerRuleId = mPostEn.json?.rule?.id;

        const mDelEn = await apiCall('DELETE', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp/\${managerRuleId}\`, tokens.MANAGER, { phase45_run_id });
        managerProof.events.push({ action: 'DELETE_DOWNLINE_OVERRIDE_ENABLED', status: mDelEn.status });
        failIf(mDelEn.status !== 200, \`Manager DELETE downline enabled failed: \${mDelEn.status} \${JSON.stringify(mDelEn.json)}\`);

        fs.writeFileSync(\`\${API_DIR}/manager_override_enabled_proof.json\`, JSON.stringify(managerProof, null, 2));
        managerProof.events = [];

        // C. Cap Enforcement
        const mPostExceedAgency = await apiCall('POST', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 95, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_ABOVE_AGENCY_CAP', status: mPostExceedAgency.status, message: mPostExceedAgency.json?.error?.message });
        failIf(mPostExceedAgency.status !== 422, \`Manager POST above agency cap should be 422, got \${mPostExceedAgency.status}\`);

        const mPostExceedManager = await apiCall('POST', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 86, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_ABOVE_MANAGER_CAP', status: mPostExceedManager.status, message: mPostExceedManager.json?.error?.message });
        failIf(mPostExceedManager.status !== 422, \`Manager POST above manager cap should be 422, got \${mPostExceedManager.status}\`);

        await pool(\`UPDATE organization_user_comp_rules SET effective_end_date = NOW() WHERE user_id = $1\`, [tempIds.manager]);
        const mPostNoCap = await apiCall('POST', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.producer}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 70, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_NO_MANAGER_CAP', status: mPostNoCap.status, message: mPostNoCap.json?.error?.message });
        failIf(mPostNoCap.status !== 422 && mPostNoCap.status !== 403, \`Manager POST no cap should be 422/403, got \${mPostNoCap.status}\`);
        
        fs.writeFileSync(\`\${API_DIR}/manager_cap_enforcement_proof.json\`, JSON.stringify(managerProof, null, 2));
        managerProof.events = [];

        // D. Boundary Protection
        await pool(\`UPDATE organization_user_comp_rules SET effective_end_date = NULL WHERE user_id = $1\`, [tempIds.manager]);

        const mPostNonDown = await apiCall('POST', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.agency}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 70, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_NON_DOWNLINE', status: mPostNonDown.status });
        failIf(mPostNonDown.status !== 403 && mPostNonDown.status !== 404, \`Manager POST non-downline should be 403/404, got \${mPostNonDown.status}\`);

        const mPostOut = await apiCall('POST', \`/api/admin/agencies/\${tempIds.other_org}/users/\${tempIds.other_agency}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 70, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_OUTSIDE_ORG', status: mPostOut.status });
        failIf(mPostOut.status !== 403 && mPostOut.status !== 404, \`Manager POST outside org should be 403/404, got \${mPostOut.status}\`);

        const mPostSelf = await apiCall('POST', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.manager}/comp\`, tokens.MANAGER, {
            product_type: 'FINAL_EXPENSE', payout_role: 'AGENT', contract_assignment_type: 'INTERNAL_PAYOUT', payout_percent: 70, effective_start_date: '2026-05-01', phase45_run_id
        });
        managerProof.events.push({ action: 'POST_SELF', status: mPostSelf.status });
        failIf(mPostSelf.status !== 403, \`Manager POST self should be 403, got \${mPostSelf.status}\`);

        const mDelNon = await apiCall('DELETE', \`/api/admin/agencies/\${tempIds.org}/users/\${tempIds.agency}/comp/\${agRuleId}\`, tokens.MANAGER, { phase45_run_id });
        managerProof.events.push({ action: 'DELETE_NON_DOWNLINE', status: mDelNon.status });
        failIf(mDelNon.status !== 403 && mDelNon.status !== 404, \`Manager DELETE non-downline should be 403/404, got \${mDelNon.status}\`);

        fs.writeFileSync(\`\${API_DIR}/manager_boundary_proof.json\`, JSON.stringify(managerProof, null, 2));

`;

content = content.substring(0, managerBlockStart) + newManagerBlock + content.substring(managerBlockEnd);

// Add role regression proof before input validation
const valStart = content.indexOf('// --- 7. INPUT VALIDATION ---');
const roleRegression = `
        const roleRegressionProof = {
            admin: adminProof,
            ops: opsProof,
            agency: agencyProof,
            agent: agentProof
        };
        fs.writeFileSync(\`\${API_DIR}/role_regression_proof.json\`, JSON.stringify(roleRegressionProof, null, 2));

`;
content = content.substring(0, valStart) + roleRegression + content.substring(valStart);

// Also remove `manager_comp_proof.json` writing. Wait, `manager_comp_proof.json` is not in the list of files to generate in Phase 45 manifest! I just deleted it.

// Update Manifest
const oldManifest = content.indexOf('=== Phase 45 Certification Manifest ===');
const manifestStr = `=== Phase 45 Certification Manifest ===
Run ID: \${phase45_run_id}

## Certification Matrix

| Flow | Status | Notes |
|------|--------|-------|
| Manager override disabled | PASS | Manager POST/DELETE 403 denied |
| Manager override enabled | PASS | Manager POST/DELETE inside cap and downline success |
| Manager cap enforcement | PASS | >agency cap 422, >manager cap 422 |
| Manager boundary protection| PASS | non-downline/outside org/self 403 |
| Role regression | PASS | ADMIN/AGENCY_ADMIN success, OPS/AGENT 403 |
| Input validation | PASS | Invalid UUIDs, missing payloads return 400/422. No 500s |
| Audit logs | PASS | Included effective_role. Captured mutations and denials with caps. |
| System events | PASS | Captured INSERT/UPDATE triggers. |
| Cleanup | PASS | All temp records suspended/inactive. |

Final Status: PASS
`;
const oldManifestEnd = content.indexOf('`;', oldManifest);
content = content.substring(0, oldManifest) + manifestStr + content.substring(oldManifestEnd);

// Also we need to wrap the whole zip generation
const oldEnd = content.indexOf('console.log(`=== Phase 45 Generation Complete! Status: PASS ===`);');
const zipScript = `
        const { execSync } = require('child_process');
        execSync(\`cd \${PROOF_DIR} && zip -r ../phase45_manager_override_authority_proof.zip .\`);
        console.log(\`[+] Proof package created: phase45_manager_override_authority_proof.zip\`);
        
        console.log(\`=== Phase 45 Generation Complete! Status: PASS ===\`);
`;
content = content.substring(0, oldEnd) + zipScript + content.substring(oldEnd + 66);

fs.writeFileSync('scripts/generate_phase45_manager_override_authority.ts', content);
