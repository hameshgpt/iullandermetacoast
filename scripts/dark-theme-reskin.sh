#!/bin/bash
# Dark theme reskin script - applies Tailwind class replacements
# UI-only changes, no business logic

# List of files to process
FILES=(
  # Batch 2 (8-14)
  "components/communications/CommunicationPanel.tsx"
  "components/communications/CommunicationList.tsx"
  "components/leads/lead-form.tsx"
  "components/policies/policy-form.tsx"
  "components/carrier-imports/reconciliation-table.tsx"
  "components/carrier-imports/upload-form.tsx"
  "components/cases/CaseCommandCenterTable.tsx"
  # Batch 3 (15-21)
  "components/cases/CaseDetailClient.tsx"
  "components/cases/CaseListClient.tsx"
  "components/cases/CaseStatusBlock.tsx"
  "components/cases/CaseSummaryCards.tsx"
  "components/operations/CarrierUpdateDrawer.tsx"
  "components/operations/CarrierUpdatesPanel.tsx"
  "components/operations/CaseDetailDrawer.tsx"
  # Batch 4 (22-28)
  "components/operations/RequirementsPanel.tsx"
  "components/ops/ExceptionDetailDrawer.tsx"
  "components/ops/ExceptionFilters.tsx"
  "components/ops/ExceptionOverviewCards.tsx"
  "components/ops/GenericExceptionTable.tsx"
  "components/ops/RepairActionDetailDrawer.tsx"
  "components/ops/RepairHistoryTable.tsx"
  # Batch 6 (36-42)
  "components/ui/notes-panel.tsx"
  "components/ui/notification-bell.tsx"
  "components/ui/tasks-panel.tsx"
  "components/documents/DocumentPanel.tsx"
  "components/hierarchy/HierarchyFilters.tsx"
  "components/hierarchy/HierarchyTables.tsx"
  "components/performance/ProducerScorecardDetail.tsx"
)

cd /Users/alexsiegel/mcfcompanysite

for f in "${FILES[@]}"; do
  if [ ! -f "$f" ]; then
    echo "SKIP (not found): $f"
    continue
  fi

  echo "Processing: $f"

  # Use perl for precise word-boundary-aware replacements in Tailwind classes
  # Order matters - do more specific patterns first

  # ===== HOVER BACKGROUNDS =====
  # hover:bg-slate-100 -> hover:bg-slate-800/40
  sed -i '' 's/hover:bg-slate-100/hover:bg-slate-800\/40/g' "$f"
  # hover:bg-slate-50 -> hover:bg-slate-800/40
  sed -i '' 's/hover:bg-slate-50/hover:bg-slate-800\/40/g' "$f"
  # hover:bg-gray-100 -> hover:bg-slate-800/40
  sed -i '' 's/hover:bg-gray-100/hover:bg-slate-800\/40/g' "$f"
  # hover:bg-gray-50 -> hover:bg-slate-800/40
  sed -i '' 's/hover:bg-gray-50/hover:bg-slate-800\/40/g' "$f"

  # ===== BACKGROUNDS (order: most specific first) =====
  # bg-gray-200 -> bg-slate-700
  sed -i '' 's/bg-gray-200/bg-slate-700/g' "$f"
  # bg-slate-100 -> bg-slate-800
  sed -i '' 's/bg-slate-100/bg-slate-800/g' "$f"
  # bg-gray-100 -> bg-slate-800
  sed -i '' 's/bg-gray-100/bg-slate-800/g' "$f"
  # bg-slate-50 -> bg-slate-950/60
  sed -i '' 's/bg-slate-50/bg-slate-950\/60/g' "$f"
  # bg-gray-50 -> bg-slate-950/60
  sed -i '' 's/bg-gray-50/bg-slate-950\/60/g' "$f"
  # bg-white -> bg-slate-900
  sed -i '' 's/bg-white/bg-slate-900/g' "$f"

  # ===== BORDERS =====
  # border-slate-300 -> border-slate-700
  sed -i '' 's/border-slate-300/border-slate-700/g' "$f"
  # border-gray-300 -> border-slate-700
  sed -i '' 's/border-gray-300/border-slate-700/g' "$f"
  # border-slate-200 -> border-slate-800
  sed -i '' 's/border-slate-200/border-slate-800/g' "$f"
  # border-gray-200 -> border-slate-800
  sed -i '' 's/border-gray-200/border-slate-800/g' "$f"
  # border-slate-100 -> border-slate-800
  sed -i '' 's/border-slate-100/border-slate-800/g' "$f"

  # ===== DIVIDERS =====
  # divide-slate-200 -> divide-slate-800
  sed -i '' 's/divide-slate-200/divide-slate-800/g' "$f"
  # divide-gray-200 -> divide-slate-800
  sed -i '' 's/divide-gray-200/divide-slate-800/g' "$f"
  # divide-slate-100 -> divide-slate-800
  sed -i '' 's/divide-slate-100/divide-slate-800/g' "$f"

  # ===== TEXT (order: darkest to lightest) =====
  # text-black -> text-slate-100
  sed -i '' 's/text-black/text-slate-100/g' "$f"
  # text-slate-900 -> text-slate-100
  sed -i '' 's/text-slate-900/text-slate-100/g' "$f"
  # text-gray-900 -> text-slate-100
  sed -i '' 's/text-gray-900/text-slate-100/g' "$f"
  # text-slate-800 -> text-slate-200
  sed -i '' 's/text-slate-800/text-slate-200/g' "$f"
  # text-gray-800 -> text-slate-200
  sed -i '' 's/text-gray-800/text-slate-200/g' "$f"
  # text-slate-700 -> text-slate-300
  sed -i '' 's/text-slate-700/text-slate-300/g' "$f"
  # text-gray-700 -> text-slate-300
  sed -i '' 's/text-gray-700/text-slate-300/g' "$f"
  # text-slate-600 -> text-slate-400
  sed -i '' 's/text-slate-600/text-slate-400/g' "$f"
  # text-gray-600 -> text-slate-400
  sed -i '' 's/text-gray-600/text-slate-400/g' "$f"
  # text-gray-400 -> text-slate-500
  sed -i '' 's/text-gray-400/text-slate-500/g' "$f"
  # text-slate-500 -> text-slate-400 (careful: do after text-slate-600)
  sed -i '' 's/text-slate-500/text-slate-400/g' "$f"
  # text-gray-500 -> text-slate-400
  sed -i '' 's/text-gray-500/text-slate-400/g' "$f"

  # ===== PLACEHOLDERS =====
  sed -i '' 's/placeholder-slate-400/placeholder-slate-500/g' "$f"
  sed -i '' 's/placeholder-gray-400/placeholder-slate-500/g' "$f"
  sed -i '' 's/placeholder-gray-500/placeholder-slate-500/g' "$f"

  # ===== SHADOWS (for cards/panels) =====
  sed -i '' 's/shadow-sm/shadow-xl/g' "$f"
  sed -i '' 's/shadow-lg/shadow-xl/g' "$f"
  sed -i '' 's/shadow-md/shadow-xl/g' "$f"

  # ===== RINGS =====
  sed -i '' 's/ring-slate-300/ring-slate-700/g' "$f"
  sed -i '' 's/ring-slate-200/ring-slate-700/g' "$f"
  sed -i '' 's/ring-gray-300/ring-slate-700/g' "$f"
  sed -i '' 's/ring-gray-200/ring-slate-700/g' "$f"

  # ===== ROUNDED UPGRADES for cards =====
  # rounded-xl -> rounded-2xl (for card/panel containers)
  # Only do this for lines that also have bg-slate-900 (i.e., main cards)
  # We'll skip this one to be safe - manual review is better

  echo "  DONE: $f"
done

echo ""
echo "All files processed!"
