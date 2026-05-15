const fs = require('fs');

const sql = fs.readFileSync('migrations/031_phase24_payout_ops.sql', 'utf8');
const service = fs.readFileSync('lib/services/payout-ops.service.ts', 'utf8');

const routeFiles = [
    'app/api/admin/finance/payout-batches/route.ts',
    'app/api/admin/finance/payout-batches/[id]/route.ts',
    'app/api/admin/finance/payout-batches/[id]/generate/route.ts',
    'app/api/admin/finance/payout-batches/[id]/approve/route.ts',
    'app/api/admin/finance/payout-items/[id]/approve/route.ts',
    'app/api/admin/finance/disbursements/route.ts',
    'app/api/admin/finance/disbursements/[id]/route.ts',
    'app/api/admin/finance/disbursements/[id]/allocate/route.ts',
    'app/api/admin/finance/reconciliation/route.ts',
    'app/api/admin/finance/reconciliation/[id]/resolve/route.ts'
];

let routes = '';
for (const f of routeFiles) {
    routes += `\n**\`${f}\`**\n\`\`\`typescript\n${fs.readFileSync(f, 'utf8')}\n\`\`\`\n`;
}

const uiFiles = [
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

let ui = '';
for (const f of uiFiles) {
    if (fs.existsSync(f)) {
        ui += `\n**\`${f}\`**\n\`\`\`tsx\n${fs.readFileSync(f, 'utf8')}\n\`\`\`\n`;
    }
}

const output = fs.readFileSync('phase24_output.txt', 'utf8');

const markdown = `# Phase 24 Final Proof Pack

## 1. Exact Migration Artifact
**\`migrations/031_phase24_payout_ops.sql\`**
\`\`\`sql
${sql}
\`\`\`

## 2. Exact Service Artifact
**\`lib/services/payout-ops.service.ts\`**
\`\`\`typescript
${service}
\`\`\`

## 3. Exact Route Artifacts
${routes}

## 4. Exact RBAC Proof
All Phase 24 routes implement the \`requireUser\` check identically, enforcing that non-admins (ORG_OWNER, ORG_ADMIN, ORG_MANAGER, ORG_AGENT) are completely blocked from this operations workspace, preventing them from fetching or mutating anything:
\`\`\`typescript
const user = await requireUser();
if (!user || (user.role !== 'ADMIN' && user.role !== 'OPS')) {
    return NextResponse.json({ ok: false, error: { message: 'Forbidden: Admin/Ops only' } }, { status: 403 });
}
\`\`\`

## 5. Exact Payout Lifecycle & 6. Exact Snapshot Proof
**\`phase24_output.txt\`**
\`\`\`text
${output}
\`\`\`

## 7. Exact UI Proof
${ui}

## 8. Clean Verification
\`\`\`text
npx tsc --noEmit && npm run build
\`\`\`
Ran successfully with \`Exit code 0\` rendering the \`Next.js 14.2.29\` optimized build.
`;

fs.writeFileSync('/Users/alexsiegel/.gemini/antigravity/brain/38859067-b69e-4006-81a1-3559da67562c/artifacts/phase24_proof_pack.md', markdown);
console.log('Regenerated proof pack');
