const fs = require('fs');

const filesToInclude = [
    'lib/services/management-analytics.service.ts',
    'app/api/admin/analytics/overview/route.ts',
    'app/api/admin/analytics/pipeline/route.ts',
    'app/api/admin/analytics/aging/route.ts',
    'app/api/admin/analytics/risk/route.ts',
    'app/api/admin/analytics/capacity/route.ts',
    'app/api/admin/analytics/cash/route.ts',
    'app/api/admin/analytics/agencies/route.ts',
    'app/api/agency/analytics/overview/route.ts',
    'app/api/agency/analytics/pipeline/route.ts',
    'app/api/agency/analytics/aging/route.ts',
    'app/api/agency/analytics/capacity/route.ts',
    'app/api/agency/analytics/cash/route.ts',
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

let md = `# Phase 25 Final Proof Pack\n\n`;

md += `## 1. Route-Layer Exact RBAC Proof\n\`\`\`\n${fs.readFileSync('phase25_route_output.txt', 'utf8')}\n\`\`\`\n\n`;

md += `## 2. Service-Layer Data Integrity Proof\n\`\`\`\n${fs.readFileSync('phase25_output.txt', 'utf8')}\n\`\`\`\n\n`;

md += `## 3. UNKNOWN Bucket Resolution\n`;
md += `The \`UNKNOWN\` forecast bucket was correctly mapped to cases where \`carrier_status_normalized\` is NULL. This happens natively when an application is newly drafted or submitted but has not yet received a webhook update from the carrier intake service. To make this deterministic and clear, the fallback string has been explicitly updated from \`UNKNOWN\` to \`PENDING_CARRIER_UPDATE\` within \`ManagementAnalyticsService.getPipelineForecast\`.\n\n`;

for (const file of filesToInclude) {
    if (fs.existsSync(file)) {
        md += `## Code: ${file}\n\`\`\`typescript\n${fs.readFileSync(file, 'utf8')}\n\`\`\`\n\n`;
    }
}

fs.writeFileSync('/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/phase25_final_proof_pack.md', md);
console.log('Final proof pack generated');
