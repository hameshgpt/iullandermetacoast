const fs = require('fs');
let content = fs.readFileSync('scripts/generate_manager_personal_vs_override_comp_proof.ts', 'utf8');

content = content.replace(/VALUES \('Test', 'Agent', 'test_agent_\$\{Date\.now\(\)\}\@metacoast\.com', 'test', 'USER', 'ACTIVE'\)/, "VALUES ('Test', 'Agent', 'test_agent_${Date.now()}@metacoast.com', 'test', 'AGENT', 'ACTIVE')");
fs.writeFileSync('scripts/generate_manager_personal_vs_override_comp_proof.ts', content, 'utf8');
