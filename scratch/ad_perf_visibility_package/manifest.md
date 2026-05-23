# MCF CRM Ad Performance Client Exception & Visibility Fix Proof Manifest

This package contains the complete technical verification of the client-side crash debugging, frontend and backend database scoping fixes, campaign mapping resolution, and visual screenshot walkthrough.

## Verification Directory Structure

- **manifest.md** - This index file.
- **ad_performance_client_exception_proof.json** - Browser console exception trace and target file debug details showing why the page originally hard-crashed on `row.margin_per_dollar_spent.toFixed`.
- **api_response_shape_proof.json** - Request parameters and JSON payload shape of the corrected `/api/admin/ad-performance` endpoint mapping rows and summaries cleanly.
- **imported_spend_counts_proof.json** - Detailed Neon database verification query showing that all 163 rows and $37,399.24 spend exist.
- **unmapped_spend_inbox_proof.json** - Audit of the Paid Media Mapping -> Unmapped Spend Inbox displaying remaining unallocated spend rows.
- **ad_performance_empty_state_proof.json** - Diff/details of the premium EmptyTableState UX fix directing admins to the Unmapped Spend Inbox when no mapped data exists.
- **ad_performance_after_mapping_proof.json** - Live SQL dataset of the dashboard rollup view showing Phase Owner with $3,276.30 spend attributed.
- **network_proof.json** - Roundtrip latency and request performance logs.
- **console_proof.txt** - Log streams of the verification and compiler tests.
- **cleanup_proof.txt** - Verification of stale background process termination.

## Visual Verification Package (Screenshots)

- **ad_performance_before_error.png** - The browser exception error screen ("Application error: a client-side exception has occurred").
- **ad_performance_fixed_empty_state.png** - The restored Ad Performance dashboard displaying the premium empty state with a "View Unmapped Spend" CTA.
- **unmapped_spend_inbox_with_imported_rows.png** - The Paid Media Mapping page showing the 163 unallocated campaign rows totaling $37,399.24.
- **mapping_preview_for_one_campaign.png** - The modal dialog for mapping the Bankers Life campaign to Phase Owner agent.
- **ad_performance_after_one_mapping.png** - The dashboard successfully displaying the attributed spend to Phase Owner.
