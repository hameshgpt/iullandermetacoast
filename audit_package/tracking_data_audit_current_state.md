# Current State Audit: CRM Tracking & Attribution Data

## 1. Executive Summary
This audit provides a precise, current-state assessment of tracking, attribution, CPA, AP, and profitability mechanisms inside the CRM. Currently, platform-level tracking for internal Meta Coast agents is highly accurate and leverages robust commission ledgers. However, **downline agency tracking for Google Ads and CPA is structurally broken** due to a missing `organization_id` foreign key on the ad spend tables, causing SQL crashes on agency performance dashboards. Furthermore, Google Ads spend is imported via passive API webhooks, meaning external automation must trigger these routes, as there are no native chron jobs polling Google inside the application.

## 2. Current Data Sources
- **Webhooks:** The CRM relies on `POST /api/webhooks/google-ads/stable` and `/intelligence` to ingest Google Ads performance data.
- **Production Records:** Applications (`applications` table) and issued policies (`policies` table) form the base of written and issued business.
- **Financial Ledgers:** `policy_commissions` and `commission_ledger_entries` store immutable financial transactions.

## 3. What Imports Automatically
- Currently, **there are no automated scheduled cron jobs pulling Google Ads data** into the Vercel app. 
- The application automatically recalculates commission ledgers when policies issue or chargeback.
- Vercel runs a scheduled job (`/api/cron/snapshots`) daily at 8:30 AM to freeze Book of Business metrics.

## 4. What Requires Manual Action
- **Google Ads Spend Import:** Because the CRM exposes passive webhooks, Alex (or an external Make.com/Zapier/Google Apps Script integration) must manually fire a POST request with the JSON payload to those endpoints. If an external script is not set up on a schedule, the import must be triggered manually every day.
- **Manual Disposition:** Changing application statuses currently requires manual action if not wired via a carrier portal webhook.

## 5. Google Script / Trigger Status
- **Existence:** There are **no Google Apps Script (`.gs`) files, GitHub Actions, or Vercel Crons** inside this repository that actively fetch Google data.
- **Trigger Type:** If an external script exists (e.g., in a Google Sheet), the CRM does not control its triggers. 
- **Recommendation:** If you currently click "Run" on a Google Sheet every day, you must continue to do so until we implement a cron job inside Vercel using the Google Ads Node.js SDK, or until you attach a Time-Driven trigger to the Apps Script.

## 6. Existing Tables and Reporting Fields
- **Google Ads Spend:** `agent_paid_media_facts` and `agent_paid_media_intelligence` (store agent_id, campaign, keyword, spend, calls, dates).
- **Policies:** `applications` and `policies` (store annual_premium, agent_id, organization_id, status, dates).
- **Financials:** `commission_ledger_entries` (store payee, entry_type, annual_premium, commission amounts).

## 7. Current Metrics We Can Calculate Reliably
- **Company-Wide CPA:** Supported.
- **Agent CPA:** Supported.
- **Gross Commission by Agent:** Supported (via `commission_ledger_entries`).
- **Net Profit after Chargebacks:** Supported.
- **Annual Premium (AP):** Supported at the Company, Agent, and Downline Agency levels.

## 8. Metrics That Are Partially Possible
- **Close Rate by Agent:** Possible, but dependent on the total number of raw leads correctly syncing from Vanillasoft vs approved policies in our CRM.

## 9. Metrics That Are Not Possible Yet
- **Downline Agency CPA / Net Profit after Ad Spend:** Not possible. The `agent_paid_media_facts` table structurally lacks an `organization_id` column.

## 10. CPA Tracking Gaps
- The `app/api/agency/ad-performance/route.ts` API currently crashes with a `500 Internal Server Error` because it attempts to filter `agent_paid_media_facts` by `organization_id`, which does not exist in the database schema. This breaks CPA leaderboards for Agency Owners.

## 11. Annual Premium/AP Tracking Gaps
- Annual Premium is stored statically in the database as `annual_premium NUMERIC(12,2)`. The database does not enforce a `monthly_premium * 12` calculation. If an external system imports a monthly premium value directly into the `annual_premium` column, calculations will be wildly inaccurate.

## 12. Agent-Level Reporting Gaps
- Highly reliable. No immediate structural gaps found for internal agents.

## 13. Downline Agency Reporting Gaps
- Severe gap in Ad Performance visibility due to the missing `organization_id` in ad spend fact tables. 
- Overrides are calculable via the newly implemented Phase 55 comp grids, but matching them against agency-specific ad spend is impossible without the missing column.

## 14. Dashboard Accuracy Review
- **Admin Ad Performance (`/admin/ad-performance`):** Accurate. Supports internal Meta Coast HQ.
- **Agency Ad Performance (`/agency/ad-performance`):** **Broken.** Will crash with PostgreSQL syntax error.
- **Agency Statements (`/admin/agencies/[id]/statements`):** Accurate. Relies on the immutable ledger.

## 15. Recommended Fixes
1. Create a migration to add `organization_id` to `agent_paid_media_facts` and `agent_paid_media_intelligence`.
2. Backfill `organization_id` on historical spend by joining to the `users` table based on the state of the user at the time of attribution.
3. Fix the PostgreSQL query in `app/api/agency/ad-performance/route.ts` so Agency Owners can see their CPA.

## 16. Suggested Next Phase Plan
**Phase 56: Attribution Hardening & Automation.** We must repair the agency-level CPA crash, add the missing foreign keys, and then replace the manual Google webhook process with a native, automated Vercel Cron job that pulls directly from the Google Ads API so you no longer have to push data manually.
