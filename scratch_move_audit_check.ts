import fs from 'fs';
let content = fs.readFileSync('scripts/generate_phase43_audit_hardening.ts', 'utf8');

// The block starts at `    // Fetch Audit Logs robustly` and ends at `if (!hasOrgStatusChange) failIf(true, "Missing ORG_STATUS_CHANGE system event");`
// Actually, let's just use regex to extract and remove it from step 5.
const regex = /\/\/ Fetch Audit Logs robustly[\s\S]*?Missing ORG_STATUS_CHANGE system event"\);\n/g;
const match = content.match(regex);
if (match) {
    let block = match[0];
    content = content.replace(block, '');
    
    // Now insert it at the very end, right before `fs.writeFileSync(\`\${BACKEND_DIR}/cleanup_proof.txt\`, cleanupLog.join('\n'));`
    const insertPoint = `    fs.writeFileSync(\`\${BACKEND_DIR}/cleanup_proof.txt\`, cleanupLog.join('\\n'));`;
    if (content.includes(insertPoint)) {
        content = content.replace(insertPoint, block + '\n' + insertPoint);
        fs.writeFileSync('scripts/generate_phase43_audit_hardening.ts', content);
        console.log("Successfully moved the audit check block.");
    } else {
        console.log("Could not find insert point.");
    }
} else {
    console.log("Could not find audit check block.");
}
