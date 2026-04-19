const fs = require('fs');
const path = require('path');

const filesToMerge = [
    'db/schema.sql',
    'db/03_comp_engine_hardening.sql',
    'db/05_compensation_versioning.sql',
    'db/06_monthly_commission_goal.sql',
    'db/07_notifications.sql',
    'db/08_tasks.sql',
    'db/09_delivery.sql',
    'db/10_automation.sql',
    'db/11_hardening_indexes.sql',
    'db/comp_engine_schema.sql'
];

let merged = '-- Canonical Initial Schema (DB Baseline Mapping)\n\n';
for (const f of filesToMerge) {
    if (fs.existsSync(f)) {
        merged += `-- SOURCE: ${f}\n`;
        merged += fs.readFileSync(f, 'utf8') + '\n\n';
    }
}

const outDir = 'migrations';
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
fs.writeFileSync(path.join(outDir, '001_initial_schema.sql'), merged);

// Rebuild schema.sql as the single point of truth explicitly syncing the baseline natively
fs.writeFileSync('db/schema.sql', `-- Canonical Source of Truth.\n-- Inherits natively from migrations/001_initial_schema.sql\n\n` + merged);

// Extinguish ambiguous overlapping sources explicitly
for (const f of filesToMerge) {
    if (f !== 'db/schema.sql') {
        if (fs.existsSync(f)) fs.unlinkSync(f);
    }
}

console.log('Successfully coalesced schema fragments into a canonical baseline.');
