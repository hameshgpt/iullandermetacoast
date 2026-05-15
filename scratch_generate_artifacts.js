const fs = require('fs');
const path = require('path');

const filesToInclude = [
    'migrations/035_phase30_attribution_truth.sql',
    'lib/services/attribution-truth.service.ts',
    'app/api/webhooks/google-ads/stable/route.ts',
    'lib/services/hierarchy-rollup.service.ts',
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
    'app/api/agency/attribution/unallocated/route.ts',
    'app/(dashboard)/admin/attribution/page.tsx',
    'app/(dashboard)/agency/attribution/page.tsx',
    'components/attribution/AttributionSummaryCards.tsx',
    'components/attribution/AttributionFilters.tsx',
    'components/attribution/AttributionTables.tsx'
];

let output = '# Phase 30 Exact Artifacts Pack\n\n';

for (const f of filesToInclude) {
    const fullPath = path.join(__dirname, f);
    if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        const ext = path.extname(f).slice(1) || 'text';
        output += `## ${f}\n\n\`\`\`${ext}\n${content}\n\`\`\`\n\n`;
    } else {
        output += `## ${f}\n\n*File not found or empty.*\n\n`;
    }
}

const artifactPath = '/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/phase30_final_proof_pack.md';
fs.mkdirSync(path.dirname(artifactPath), { recursive: true });
fs.writeFileSync(artifactPath, output);
console.log('Artifact pack created successfully at: ' + artifactPath);
