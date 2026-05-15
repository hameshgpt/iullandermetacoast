const fs = require('fs');

const filesToInclude = [
    'lib/services/management-analytics.service.ts',
    'app/api/admin/analytics/overview/route.ts',
    'app/api/agency/analytics/overview/route.ts',
    'app/(dashboard)/admin/analytics/page.tsx',
    'app/(dashboard)/agency/analytics/page.tsx',
    'components/analytics/ExecutiveOverviewCards.tsx',
    'components/analytics/PipelineForecastTable.tsx',
    'components/analytics/AgingRiskTable.tsx',
    'components/analytics/CapacityPlanningTable.tsx',
    'components/analytics/CashVisibilityCards.tsx',
    'components/analytics/AgencyRollupTable.tsx',
    'components/analytics/AnalyticsFilters.tsx'
];

let md = `# Phase 25 Proof Pack\n\n`;

md += `## 1. Verification Output\n\`\`\`\n${fs.readFileSync('phase25_output.txt', 'utf8')}\n\`\`\`\n\n`;

for (const file of filesToInclude) {
    if (fs.existsSync(file)) {
        md += `## 2. ${file}\n\`\`\`typescript\n${fs.readFileSync(file, 'utf8')}\n\`\`\`\n\n`;
    }
}

fs.writeFileSync('/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/phase25_proof_pack.md', md);
console.log('Proof pack generated');
