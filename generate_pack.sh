#!/bin/bash
OUTPUT="/Users/alexsiegel/.gemini/antigravity/brain/6b8e01a9-ca7c-4146-bdab-50a6b8eff715/artifacts/phase31_code_pack.md"
echo "# Phase 31 Artifact Code Pack" > "$OUTPUT"
echo "" >> "$OUTPUT"

FILES=(
"migrations/037_phase31_chargeback_accounting.sql"
"lib/services/chargeback-accounting.service.ts"
"app/api/admin/chargebacks/route.ts"
"app/api/admin/chargebacks/overview/route.ts"
"app/api/admin/chargebacks/agents/route.ts"
"app/api/admin/chargebacks/managers/route.ts"
"app/api/admin/chargebacks/agencies/route.ts"
"app/api/admin/chargebacks/[id]/route.ts"
"app/api/admin/chargebacks/[id]/entries/route.ts"
"app/api/agency/chargebacks/route.ts"
"app/api/agency/chargebacks/overview/route.ts"
"app/api/agency/chargebacks/agents/route.ts"
"app/api/agency/chargebacks/managers/route.ts"
"app/api/agency/chargebacks/[id]/route.ts"
"app/(dashboard)/admin/chargebacks/page.tsx"
"app/(dashboard)/admin/chargebacks/[id]/page.tsx"
"app/(dashboard)/agency/chargebacks/page.tsx"
"app/(dashboard)/agency/chargebacks/[id]/page.tsx"
"components/chargebacks/AgentChargebackExposureTable.tsx"
"components/chargebacks/ManagerChargebackExposureTable.tsx"
"components/chargebacks/AgencyChargebackExposureTable.tsx"
"components/chargebacks/ChargebackCaseTable.tsx"
"components/chargebacks/ChargebackEntryTable.tsx"
"components/chargebacks/ChargebackOverviewCards.tsx"
"components/chargebacks/ChargebackFilters.tsx"
"lib/services/hierarchy-rollup.service.ts"
"app/api/applications/[id]/route.ts"
"app/api/policies/[id]/route.ts"
"app/api/documents/[id]/route.ts"
"app/api/communications/[id]/route.ts"
"app/api/notes/[id]/route.ts"
"app/api/tasks/[id]/route.ts"
)

for file in "${FILES[@]}"; do
    echo "## $file" >> "$OUTPUT"
    
    # Determine language
    if [[ $file == *.sql ]]; then
        lang="sql"
    elif [[ $file == *.tsx ]]; then
        lang="tsx"
    else
        lang="typescript"
    fi

    echo "\`\`\`$lang" >> "$OUTPUT"
    cat "$file" >> "$OUTPUT"
    echo "\`\`\`" >> "$OUTPUT"
    echo "" >> "$OUTPUT"
done

