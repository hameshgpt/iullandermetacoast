const fs = require('fs');

const files = [
    'app/(dashboard)/admin/analytics/page.tsx',
    'app/(dashboard)/agency/analytics/page.tsx',
    'components/analytics/AgencyRollupTable.tsx',
    'components/analytics/AgingRiskTable.tsx',
    'components/analytics/AnalyticsFilters.tsx',
    'components/analytics/CapacityPlanningTable.tsx',
    'components/analytics/CashVisibilityCards.tsx',
    'components/analytics/ExecutiveOverviewCards.tsx',
    'components/analytics/PipelineForecastTable.tsx'
];

for (const file of files) {
    if (fs.existsSync(file)) {
        let content = fs.readFileSync(file, 'utf8');
        content = content.replace(/\\n/g, ''); // Remove literal \n
        if (file.includes('ExecutiveOverviewCards.tsx')) {
            content = content.replace('Stale (>14d)', 'Stale (&gt;14d)');
        }
        fs.writeFileSync(file, content);
    }
}
console.log('Fixed UI files');
