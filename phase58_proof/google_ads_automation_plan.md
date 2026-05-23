# Google Ads Automation Plan

This plan details the implementation strategy for a native, scheduled Google Ads integration within the Vercel application, eliminating the need for manual webhook pushes or external Google Scripts.

## Core Architecture
- **Environment:** The integration will run as a native Vercel Cron Job (`/api/cron/google-ads-sync`).
- **Schedule:** Runs daily at `04:00 AM UTC` to ensure Google Ads has finalized the previous day's attribution data.

## Questions & Answers

**1. Are we using one Google Ads account or MCC?**
We will authenticate using a Google Ads Manager Account (MCC) developer token to allow syncing across multiple nested sub-accounts if necessary, though it will target specific configured Customer IDs.

**2. What customer IDs need to be synced?**
The integration will read from a new `google_ads_accounts` database table or environment variable (`GOOGLE_ADS_CUSTOMER_IDS="123-456-7890,..."`) to determine which accounts to pull.

**3. What campaigns should be included?**
By default, all active Search and Performance Max campaigns within the configured Customer IDs will be synced. Filtering can be implemented via naming conventions (e.g., `campaign.name LIKE '%[MC]%'`) if required.

**4. What date window should sync daily?**
The sync will pull a rolling **7-day window** (`DURING LAST_7_DAYS`). This ensures any delayed attribution (e.g., clicks that convert days later) are captured and reconciled idempotently.

**5. What metrics should be imported?**
- `metrics.cost_micros` (Spend)
- `metrics.clicks` (Clicks)
- `metrics.impressions` (Impressions)
- `metrics.conversions` (Conversions / Calls)
- `campaign.id` and `campaign.name`
- `ad_group.id` and `ad_group.name`
- `search_term_view.search_term` (Keywords)
- `segments.date` (Date)

**6. What attribution grain should be stored?**
Data will be stored at the **Agent + Keyword + Date** grain in `agent_paid_media_intelligence`, rolling up into `agent_paid_media_facts` by `Campaign + Date`.

**7. How will `agent_id` be assigned?**
Agent assignment will occur via **Tracking Templates / ValueTrack parameters**. The Google Ads URLs must include `?agent_id={customparam}`. The integration will parse the final URL or custom parameter to map the spend directly to a user in the CRM.

**8. How will `organization_id` be assigned?**
`organization_id` will be automatically resolved during insertion by querying the `agent_id`'s active primary `organization_memberships`.

**9. How will spend be allocated if one campaign serves multiple agents/agencies?**
If a campaign uses a shared pool (no distinct `agent_id` parameter), the spend will be ingested into `paid_media_spend_rows` as `UNALLOCATED`. A separate engine (or manual UI) will assign the spend evenly across agents who received leads from that campaign that day, weighted by lead volume.

**10. What dedupe key prevents duplicate imports?**
The database utilizes an `ON CONFLICT` block using a composite unique key: `(agent_id, attribution_date, google_customer_id, campaign_id, ad_group_id, keyword_id)`. Updates will overwrite metrics (idempotent upsert).

**11. Where are sync logs stored?**
Logs will be written to `paid_media_spend_batches` with `status = 'IMPORTED' | 'FAILED' | 'RECONCILED'`, along with granular system events in `system_events`.

**12. How are failures retried?**
Vercel Cron does not natively retry. Failures will alert the team, and the route can be triggered manually via a securely authenticated GET/POST request from the Admin Dashboard. Because it uses a rolling 7-day window, a missed day will automatically be caught the next day.

**13. Who gets alerted when sync fails?**
Failures will trigger an executive alert (via the Phase 38 Executive Alerts pipeline) to the `OPS` team email and internal Slack/Discord channel.

**14. What credentials/environment variables are required?**
- `GOOGLE_ADS_CLIENT_ID`
- `GOOGLE_ADS_CLIENT_SECRET`
- `GOOGLE_ADS_DEVELOPER_TOKEN` (From MCC)
- `GOOGLE_ADS_REFRESH_TOKEN`
- `GOOGLE_ADS_CUSTOMER_IDS` (Comma-separated)
