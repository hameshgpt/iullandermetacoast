#!/bin/bash
# Dark theme reskin script — UI class-only changes
# Processes all 38 component files

FILES=(
  "components/clients/unified-deal-form.tsx"
  "components/clients/add-policy-form.tsx"
  "components/clients/client-form.tsx"
  "components/clients/policies-panel.tsx"
  "components/applications/application-form.tsx"
  "components/communications/CommunicationPanel.tsx"
  "components/communications/CommunicationList.tsx"
  "components/leads/lead-form.tsx"
  "components/policies/policy-form.tsx"
  "components/carrier-imports/reconciliation-table.tsx"
  "components/carrier-imports/upload-form.tsx"
  "components/cases/CaseCommandCenterTable.tsx"
  "components/cases/CaseDetailClient.tsx"
  "components/cases/CaseListClient.tsx"
  "components/cases/CaseStatusBlock.tsx"
  "components/cases/CaseSummaryCards.tsx"
  "components/AgentApplicationForm.tsx"
  "components/LeadForm.tsx"
  "components/ui/activity-timeline.tsx"
  "components/ui/agent-achievement-provider.tsx"
  "components/ui/agent-login-button.tsx"
  "components/ui/contact-attempts-panel.tsx"
  "components/ui/documents-panel.tsx"
  "components/ui/entity-link.tsx"
  "components/ui/notes-panel.tsx"
  "components/ui/notification-bell.tsx"
  "components/ui/tasks-panel.tsx"
  "components/operations/CarrierUpdateDrawer.tsx"
  "components/operations/CarrierUpdatesPanel.tsx"
  "components/operations/CaseDetailDrawer.tsx"
  "components/operations/RequirementsPanel.tsx"
  "components/ops/ExceptionDetailDrawer.tsx"
  "components/ops/ExceptionFilters.tsx"
  "components/ops/ExceptionOverviewCards.tsx"
  "components/ops/GenericExceptionTable.tsx"
  "components/ops/RepairActionDetailDrawer.tsx"
  "components/ops/RepairHistoryTable.tsx"
  "components/ops/RunRepairActionDrawer.tsx"
)

for f in "${FILES[@]}"; do
  fp="$f"
  if [ ! -f "$fp" ]; then
    echo "SKIP (not found): $fp"
    continue
  fi
  echo "Processing: $fp"

  # Use perl for more reliable in-place editing on macOS
  # Order matters: do the most specific patterns first to avoid double-replacement

  perl -pi -e '
    # === EMERALD ACCENT ===
    s/bg-emerald-50\/50/bg-emerald-950\/30/g;
    s/bg-emerald-50/bg-emerald-950\/30/g;
    s/border-emerald-100/border-emerald-900\/50/g;
    s/border-emerald-200/border-emerald-800/g;
    s/text-emerald-800/text-emerald-300/g;
    s/text-emerald-700/text-emerald-400/g;
    s/text-emerald-600\/70/text-emerald-400\/70/g;
    s/text-emerald-600/text-emerald-400/g;
    s/bg-emerald-100/bg-emerald-900\/40/g;

    # === INDIGO ACCENT ===
    s/hover:bg-indigo-100/hover:bg-indigo-900\/40/g;
    s/bg-indigo-50/bg-indigo-950\/30/g;
    s/bg-indigo-100/bg-indigo-900\/40/g;
    s/hover:text-indigo-700/hover:text-indigo-300/g;
    s/text-indigo-700/text-indigo-300/g;
    s/text-indigo-600/text-indigo-400/g;

    # === BLUE ACCENT ===
    s/hover:bg-blue-100/hover:bg-blue-900\/40/g;
    s/bg-blue-50/bg-blue-950\/30/g;
    s/bg-blue-100/bg-blue-900\/40/g;
    s/hover:text-blue-700/hover:text-blue-300/g;
    s/text-blue-700/text-blue-300/g;
    s/text-blue-600/text-blue-400/g;

    # === AMBER ACCENT ===
    s/hover:bg-amber-100/hover:bg-amber-900\/40/g;
    s/bg-amber-50/bg-amber-950\/30/g;
    s/bg-amber-100/bg-amber-900\/40/g;
    s/hover:text-amber-700/hover:text-amber-300/g;
    s/text-amber-800/text-amber-300/g;
    s/text-amber-700/text-amber-300/g;
    s/text-amber-600/text-amber-400/g;

    # === RED ACCENT ===
    s/hover:bg-red-100/hover:bg-red-900\/40/g;
    s/bg-red-50/bg-red-950\/30/g;
    s/bg-red-100/bg-red-900\/40/g;
    s/hover:text-red-700/hover:text-red-300/g;
    s/text-red-800/text-red-300/g;
    s/text-red-700/text-red-300/g;
    s/text-red-600/text-red-400/g;

    # === PURPLE ACCENT ===
    s/hover:bg-purple-100/hover:bg-purple-900\/40/g;
    s/bg-purple-50/bg-purple-950\/30/g;
    s/bg-purple-100/bg-purple-900\/40/g;
    s/text-purple-700/text-purple-300/g;
    s/text-purple-600/text-purple-400/g;

    # === CYAN ACCENT ===
    s/hover:bg-cyan-100/hover:bg-cyan-900\/40/g;
    s/bg-cyan-50/bg-cyan-950\/30/g;
    s/bg-cyan-100/bg-cyan-900\/40/g;
    s/text-cyan-700/text-cyan-300/g;
    s/text-cyan-600/text-cyan-400/g;

    # === YELLOW ACCENT ===
    s/bg-yellow-50/bg-yellow-950\/30/g;
    s/bg-yellow-100/bg-yellow-900\/40/g;
    s/text-yellow-800/text-yellow-300/g;
    s/text-yellow-700/text-yellow-300/g;
    s/text-yellow-600/text-yellow-400/g;
    s/border-yellow-200/border-yellow-800/g;
    s/border-yellow-100/border-yellow-900\/50/g;

    # === ORANGE ACCENT ===
    s/bg-orange-50/bg-orange-950\/30/g;
    s/bg-orange-100/bg-orange-900\/40/g;
    s/text-orange-800/text-orange-300/g;
    s/text-orange-700/text-orange-300/g;
    s/text-orange-600/text-orange-400/g;

    # === HOVER STATES (must come before base bg replacements) ===
    s/hover:bg-slate-50/hover:bg-slate-800/g;
    s/hover:bg-slate-100/hover:bg-slate-700/g;

    # === BG-BRAND-NAVY/5 → /10 ===
    s/bg-brand-navy\/5/bg-brand-navy\/10/g;

    # === SLATE BACKGROUNDS (specific to general) ===
    # bg-slate-50/50 (headers with opacity)
    s/bg-slate-50\/50/bg-slate-950\/40/g;
    # bg-slate-50 (headers/sections)
    s/bg-slate-50/bg-slate-950\/60/g;
    # bg-slate-100 (elevated)
    s/bg-slate-100/bg-slate-800/g;
    # bg-white → bg-slate-900
    s/bg-white/bg-slate-900/g;

    # === BORDERS ===
    s/border-slate-300/border-slate-700/g;
    s/border-slate-200/border-slate-800/g;
    s/border-slate-100/border-slate-800/g;

    # === RING (buttons) ===
    s/ring-slate-300/ring-slate-700/g;
    s/ring-slate-200/ring-slate-700/g;

    # === DIVIDERS ===
    s/divide-slate-200/divide-slate-800/g;
    s/divide-slate-100/divide-slate-800/g;

    # === TEXT (most specific first) ===
    s/text-slate-900/text-slate-100/g;
    s/text-slate-800/text-slate-200/g;
    s/text-slate-700/text-slate-300/g;
    s/text-slate-600/text-slate-400/g;
    s/text-slate-500/text-slate-400/g;
    # For decorative/placeholder icons that were text-slate-400 → text-slate-500
    # We skip this one since text-slate-400 is already our target for 500/600
    # For decorative large icons that were text-slate-300 → text-slate-600
    s/(?<!\-)text-slate-300/text-slate-500/g;
    # text-slate-200 (decorative) → text-slate-700
    s/(?<!\-)text-slate-200/text-slate-600/g;

    # === HOVER TEXT ===
    s/hover:text-slate-900/hover:text-slate-100/g;

    # === PLACEHOLDER ===
    s/placeholder-slate-400/placeholder-slate-500/g;

    # === SHADOWS on cards ===
    # shadow-sm → shadow-xl (only for cards, but safe to apply broadly since forms use it too)
    # Not doing this globally — too aggressive. Only targeting card containers.

    # === ROUNDED on outer cards ===
    # rounded-xl → rounded-2xl (only for outer card containers)
    # Not doing this globally either.

    # === BG-SLATE-200 (used for divider lines in timelines) ===
    s/bg-slate-200/bg-slate-700/g;
  ' "$fp"

done

echo ""
echo "=== Dark theme reskin complete ==="
echo "Processed ${#FILES[@]} files"
