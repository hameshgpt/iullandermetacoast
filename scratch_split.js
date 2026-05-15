const fs = require('fs');

const coreFiles = [
    'migrations/035_phase30_attribution_truth.sql',
    'lib/services/attribution-truth.service.ts',
    'app/api/webhooks/google-ads/stable/route.ts',
    'lib/services/hierarchy-rollup.service.ts'
];

const apiFiles = [
    'app/api/admin/attribution/overview/route.ts',
    'app/api/admin/attribution/batches/route.ts',
    'app/api/admin/attribution/batches/[id]/route.ts',
    'app/api/admin/attribution/batches/[id]/allocate/route.ts',
    'app/api/admin/attribution/batches/[id]/reconcile/route.ts',
    'app/api/admin/attribution/agents/route.ts',
    'app/api/admin/attribution/managers/route.ts',
    'app/api/admin/attribution/agencies/route.ts',
    'app/api/admin/attribution/carriers/route.ts',
    'app/api/admin/attribution/unallocated/route.ts',
    'app/api/admin/attribution/ambiguous/route.ts',
    'app/api/agency/attribution/overview/route.ts',
    'app/api/agency/attribution/agents/route.ts',
    'app/api/agency/attribution/managers/route.ts',
    'app/api/agency/attribution/unallocated/route.ts'
];

const uiFiles = [
    'app/(dashboard)/admin/attribution/page.tsx',
    'app/(dashboard)/agency/attribution/page.tsx',
    'app/(dashboard)/admin/attribution/batches/[id]/page.tsx',
    'components/attribution/AttributionSummaryCards.tsx',
    'components/attribution/AttributionFilters.tsx',
    'components/attribution/AttributionTables.tsx'
];

function generateMarkdown(files) {
    let out = '';
    for (const f of files) {
        if (fs.existsSync(f)) {
            out += `## ${f}\n\n\`\`\`\n${fs.readFileSync(f, 'utf8')}\n\`\`\`\n\n`;
        }
    }
    return out;
}

fs.writeFileSync('part1.txt', generateMarkdown(coreFiles));
fs.writeFileSync('part2.txt', generateMarkdown(apiFiles));
fs.writeFileSync('part3.txt', generateMarkdown(uiFiles));
console.log('Split into part1.txt, part2.txt, part3.txt');
