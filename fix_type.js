const fs = require('fs');
let content = fs.readFileSync('scripts/generate_manager_personal_vs_override_comp_proof.ts', 'utf8');

content = content.replace(/const URL = 'https:\/\/www\.metacoastfinancial\.com';/, "const URL = 'http://localhost:3001';");

fs.writeFileSync('scripts/generate_manager_personal_vs_override_comp_proof.ts', content, 'utf8');
