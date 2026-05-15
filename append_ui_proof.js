const fs = require('fs');

const files = [
    'app/(dashboard)/admin/finance/payout-batches/page.tsx',
    'app/(dashboard)/admin/finance/payout-batches/[id]/page.tsx',
    'app/(dashboard)/admin/finance/disbursements/page.tsx',
    'app/(dashboard)/admin/finance/reconciliation/page.tsx',
    'components/finance/PayoutBatchTable.tsx',
    'components/finance/PayoutBatchDetail.tsx',
    'components/finance/RecordDisbursementDrawer.tsx',
    'components/finance/AllocateDisbursementDrawer.tsx',
    'components/finance/ReconciliationTable.tsx'
];

let output = '\n\n## 7. UI Proof\n';

for (const f of files) {
    if (fs.existsSync(f)) {
        output += `\n**${f}**\n\`\`\`tsx\n`;
        output += fs.readFileSync(f, 'utf8');
        output += `\n\`\`\`\n`;
    } else {
        output += `\n**${f}**\nFile not found.\n`;
    }
}

const proofPath = '/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/phase24_proof_pack.md';

const current = fs.readFileSync(proofPath, 'utf8');
const newContent = current.replace('## 7. Exact UI Proof\nAll Next.js components and pages for the backend Admin view were successfully generated and type-checked perfectly in build. See actual files in repository for reference:\n- `app/(dashboard)/admin/finance/payout-batches/page.tsx`\n- `app/(dashboard)/admin/finance/payout-batches/[id]/page.tsx`\n- `app/(dashboard)/admin/finance/disbursements/page.tsx`\n- `app/(dashboard)/admin/finance/reconciliation/page.tsx`\n- `components/finance/PayoutBatchTable.tsx`\n- `components/finance/PayoutBatchDetail.tsx`\n- `components/finance/RecordDisbursementDrawer.tsx`\n- `components/finance/AllocateDisbursementDrawer.tsx`\n- `components/finance/ReconciliationTable.tsx`', output);

fs.writeFileSync(proofPath, newContent);
console.log('Appended UI files to proof pack.');
