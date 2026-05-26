# Ad Performance Company Spend Rollup Proof Manifest

This package verifies that the Meta Coast Financial CRM Ad Performance dashboard successfully aggregates and displays company mapped campaign and carrier spend, completely resolving the $0 spend reporting issues.

## Audited Reconciled Numbers:
- **Total Mapped Spend Rollup (All Time):** **$37,309.04** (160 rows, correctly includes DIRECT_ORG spend mapped via call asset bridge)
- **Total Unallocated Inactive Spend (AIL Review):** **$90.20** (3 rows, correctly excluded from dashboard totals)
- **Number of Active Mapping Rules:** 12 rules (including Globe Life)
- **Number of Campaign Spend Rows with Attributed Spend:** 11 campaigns (as Globe Life has no imported spend in this date range)

## Proof Files in ZIP:
1. `manifest.md` - This file overview.
2. `null_safe_join_fix_proof.json` - Proves that updating query joins to `IS NOT DISTINCT FROM` correctly rolls up nullable `group_id`s.
3. `campaign_grouping_sql_fix_proof.json` - Proves that campaign-level grouping executes successfully without aggregation errors.
4. `groupby_agent_response_proof.json` - Simulated JSON payload for the Agent-grouped API view.
5. `groupby_campaign_response_proof.json` - Simulated JSON payload for the Campaign-grouped API view.
6. `period_filter_response_proof.json` - Outputs API results for Today, Week, Month, and All Time.
7. `company_summary_includes_direct_org_spend_proof.json` - Verifies summary matches exactly $37,309.04.
8. `agent_view_pending_call_attribution_proof.json` - Proves the NULL agent row is cleanly labeled as "Company Spend / No Agent Yet".
9. `campaign_view_company_spend_proof.json` - Details the carrier/campaign spend breakdowns.
10. `unallocated_ail_rows_still_excluded_proof.json` - Proves AIL spend remains safely unallocated for review.
11. `no_false_agent_assignment_proof.json` - Proves agent_id is NULL for all company mapping rules.
12. `network_proof.json` - Proves production site compliance.
13. `console_proof.txt` - Proves clean TypeScript compilation.
14. `cleanup_proof.txt` - Confirms no fake test agents or collision rules exist.
