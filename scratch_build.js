const fs = require('fs');

const files = [
    'lib/services/hierarchy-rollup.service.ts',
    'app/api/admin/hierarchy/overview/route.ts',
    'app/api/admin/hierarchy/agents/route.ts',
    'app/api/admin/hierarchy/managers/route.ts',
    'app/api/admin/hierarchy/agencies/route.ts',
    'app/api/admin/hierarchy/carriers/route.ts',
    'app/api/admin/hierarchy/override/route.ts',
    'app/api/admin/hierarchy/exposure/route.ts',
    'app/api/agency/hierarchy/overview/route.ts',
    'app/api/agency/hierarchy/agents/route.ts',
    'app/api/agency/hierarchy/managers/route.ts',
    'app/api/agency/hierarchy/override/route.ts',
    'app/api/agency/hierarchy/exposure/route.ts',
    'app/(dashboard)/admin/hierarchy/page.tsx',
    'app/(dashboard)/agency/hierarchy/page.tsx',
    'components/hierarchy/HierarchySummaryCards.tsx',
    'components/hierarchy/HierarchyTables.tsx',
    'components/hierarchy/HierarchyFilters.tsx'
];

let packContent = `# Phase 29 Exact Artifact Pack

This document contains the exact finalized code for the Hierarchy Economics Engine, Routes, and Dashboards.

## 1. Service Logic
\`\`\`typescript
${fs.readFileSync('lib/services/hierarchy-rollup.service.ts', 'utf8')}
\`\`\`

## 2. API Routes
`;

for (const file of files.filter(f => f.includes('/api/'))) {
    packContent += `### ${file}\n\`\`\`typescript\n${fs.readFileSync(file, 'utf8')}\n\`\`\`\n\n`;
}

packContent += `## 3. Pages & UI Components\n`;

for (const file of files.filter(f => !f.includes('/api/') && !f.includes('lib/services'))) {
    packContent += `### ${file}\n\`\`\`tsx\n${fs.readFileSync(file, 'utf8')}\n\`\`\`\n\n`;
}

packContent += `## 4. Verification Proof Output\n\`\`\`\n${fs.readFileSync('proof_output.txt', 'utf8')}\n\`\`\`\n`;

fs.writeFileSync('/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/phase29_final_proof_pack.md', packContent);
fs.writeFileSync('/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/walkthrough.md', packContent);
console.log('Done building exact artifact pack.');
