# Phase 59: Existing System Review

## 1. Executive Summary
Before proceeding with Phase 59 (Google Ads Script Integration Verification & Stabilization), a comprehensive review of the existing Marketing Analytics, API webhooks, and database schemas was performed. This review confirmed significant fragmentation in the Marketing Analytics UI, hardcoded assumptions within the Google Ads scripts (such as `DEFAULT_AGENT_ID`), and structural vulnerabilities in secret management. The objective of Phase 59 is to replace these rigid, scattered systems with a unified, dynamic mapping architecture and consolidated UI.

## 2. Existing Marketing Analytics UI Inventory
There is substantial fragmentation and overlap across the marketing and performance interfaces.
- `app/(dashboard)/admin/ad-performance/page.tsx`: Working. Primary dashboard for global ad metrics.
- `app/(dashboard)/admin/marketing/*`: Multiple scattered pages including campaign-roi, carrier-flips, and intercept reporting. High overlap risk with `ad-performance`.
- `app/(dashboard)/admin/analytics/page.tsx`: Redundant analytics view.
- `app/(dashboard)/agency/performance/page.tsx`: Working. Provides strict agency-scoped tracking.

**Recommendation:** Consolidate the scattered `/admin/marketing/` and `/admin/analytics/` routes into the centralized `/admin/ad-performance` module to avoid duplicating truth.

## 3. Existing API Route Inventory
- `/api/webhooks/google-ads/stable/route.ts`: Operational but expects payloads with a hardcoded `agent_id`. Phase 58 added capability for `organization_id`, but the webhook heavily depends on the Google Ads script to do the mapping.
- `/api/webhooks/google-ads/intelligence/route.ts`: Similar state to the stable webhook.
- `/api/admin/ad-performance/route.ts` & `/api/agency/ad-performance/route.ts`: Fully operational and hardened during Phase 58.

## 4. Existing Paid Media Tables / Views
- `spend_allocations`: The core authoritative table for attributing spend to `agent_id` or `organization_id`.
- `agent_paid_media_facts`: A VIEW layered over `spend_allocations`.
- `agent_paid_media_intelligence`: Base table for keyword-level facts.
- **Note:** There is currently NO table managing dynamic mapping definitions (e.g., campaign-to-agent).

## 5. Existing Mapping Logic
- **Google Ads Scripts:** Currently, the scripts contain hardcoded dictionaries mapping DIDs to Carriers. Worse, they blindly assign all unmapped or unresolvable spend to a hardcoded `DEFAULT_AGENT_ID`. This is an anti-pattern that corrupts canonical agent CPA.
- **CRM Layer:** The CRM attempts to resolve `organization_id` from the provided `agent_id` (added in Phase 58), but has no capability to dynamically map campaign IDs to agents or agencies.

**Recommendation:** Remove ALL mapping logic from Google Ads Scripts. Migrate DID, Carrier, Agent, and Agency mapping directly into a new CRM database table (`paid_media_campaign_mappings`).

## 6. Existing Google Ads Script Behavior
Based on the code analysis:
- The "Intraday" feed targets `TODAY`.
- The "Overnight Reconciliation" feed targets `LAST_7_DAYS`.
- The webhooks rely entirely on Google Ads for payload validation.
- **CRITICAL:** The webhook secret (`process.env.ADS_WEBHOOK_SECRET`) is hardcoded directly into the JavaScript body of the Google Ads scripts.

## 7. Phase 58 Interaction
Phase 58 successfully implemented the necessary schema fields (`organization_id`) in `spend_allocations` and the fact views. It also hardened the API routes to respect dynamic groupings and strict agency isolation. Phase 59 will utilize this foundation by dynamically resolving those IDs before inserting into `spend_allocations`. No Phase 58 logic needs to be rewritten.

## 8. Overlap / Duplication Risks
- **Risk:** Creating a "Mapping Center UI" inside `/admin/marketing` when `/admin/ad-performance` is the canonical truth source. 
- **Risk:** Rebuilding the `LAST_7_DAYS` UPSERT logic when the existing webhook already clears and rewrites batches for idempotency (see `route.ts`). We must maintain this exact UPSERT mechanism to prevent double-counting.
- **Risk:** The DID `8006834948` being reused across MassMutual and Transamerica. Dynamic mapping MUST support strict `effective_start_date` and `effective_end_date` bounds to prevent historical mutation.

## 9. Recommended Final Architecture
- **UI:** Integrate the new Mapping Center directly into `/admin/ad-performance` as a settings tab or sub-route to centralize workflows. Remove the redundant `/admin/marketing/*` clutter.
- **Database:** Create `paid_media_campaign_mappings` to act as the central authority.
- **Webhooks:** Rebuild the CRM webhooks to perform the mapping. The Google Ads scripts should become "dumb" pushers of raw IDs and spend data.
- **Unmapped Spend:** The CRM webhook should assign `UNALLOCATED` to spend lacking a mapping, keeping `agent_id` and `organization_id` NULL. This unallocated spend will be surfaced in a dedicated UI tab for operational resolution.

## 10. Build Plan After Review
1. Rotate the Webhook Secret in Vercel.
2. Build the `paid_media_campaign_mappings` table.
3. Update the CRM webhooks to query the mapping table and handle `UNALLOCATED` states.
4. Modify the Google Ads Script payloads to remove hardcoded mapping and securely reference `PropertiesService` for the webhook secret.
5. Generate the complete proof suite verifying effective dating and deduplication.

## 11. Items Requiring Alex Confirmation
- Can you confirm if you'd like to proceed with consolidating the disjointed `/admin/marketing` pages into the central `/admin/ad-performance` dashboard?
- Can you provide the exact schedule configuration for the Google Ads Scripts from the UI so I can document their automatic status?
- Please provide the source code of the Google Ads Scripts so I can rewrite them without the hardcoded mapping/secrets.
