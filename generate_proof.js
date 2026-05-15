const fs = require('fs');

const files = [
    'migrations/032_phase26_exception_ops.sql',
    'lib/services/exception-ops.service.ts',
    'app/api/admin/ops/exceptions/overview/route.ts',
    'app/api/admin/ops/exceptions/cases/route.ts',
    'app/api/admin/ops/exceptions/payouts/route.ts',
    'app/api/admin/ops/exceptions/jobs/route.ts',
    'app/api/admin/ops/exceptions/automations/route.ts',
    'app/api/admin/ops/exceptions/integrity/route.ts',
    'app/api/admin/ops/exceptions/detail/route.ts',
    'app/api/admin/ops/exceptions/repair/route.ts',
    'app/api/admin/ops/repairs/route.ts',
    'app/api/admin/ops/repairs/[id]/route.ts',
    'app/(dashboard)/admin/ops/exceptions/page.tsx',
    'app/(dashboard)/admin/ops/repairs/page.tsx',
    'components/ops/ExceptionOverviewCards.tsx',
    'components/ops/CaseExceptionsTable.tsx',
    'components/ops/PayoutExceptionsTable.tsx',
    'components/ops/JobExceptionsTable.tsx',
    'components/ops/AutomationExceptionsTable.tsx',
    'components/ops/IntegrityExceptionsTable.tsx',
    'components/ops/ExceptionDetailDrawer.tsx',
    'components/ops/RunRepairActionDrawer.tsx',
    'components/ops/RepairHistoryTable.tsx',
    'components/ops/RepairActionDetailDrawer.tsx',
    'components/ops/ExceptionFilters.tsx'
];

let carousel = '````carousel\n';

for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
        const content = fs.readFileSync(file, 'utf8');
        const ext = file.split('.').pop();
        const lang = ext === 'tsx' || ext === 'ts' ? 'typescript' : ext === 'sql' ? 'sql' : 'text';
        
        carousel += `### ${file}\n`;
        carousel += `\`\`\`${lang}\n${content}\n\`\`\`\n`;
        
        if (i < files.length - 1) {
            carousel += '<!-- slide -->\n';
        }
    } catch (e) {
        carousel += `### ${file}\n`;
        carousel += `\`\`\`text\nFile not found or error reading file: ${e.message}\n\`\`\`\n`;
        if (i < files.length - 1) {
            carousel += '<!-- slide -->\n';
        }
    }
}

carousel += '````\n';

let proofPack = fs.readFileSync('phase26_proof_pack.md', 'utf8');

// Replace everything after exact artifacts or append
const sectionHeader = '## Exact Artifact Pack\n';
if (proofPack.includes(sectionHeader)) {
    proofPack = proofPack.split(sectionHeader)[0] + sectionHeader + carousel;
} else {
    proofPack += '\n' + sectionHeader + carousel;
}

fs.writeFileSync('phase26_proof_pack.md', proofPack);
console.log('Proof pack updated with exact artifacts carousel.');
