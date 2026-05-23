# Phase 59: Final Google Ads Manual Setup Package

## 1. CRM Production-Ready Confirmation

Before touching Google Ads, I have actively verified the CRM production environment:
- ✅ **Vercel Production** has the new `ADS_WEBHOOK_SECRET` securely set.
- ✅ **Old Secret Deprecated**: The old exposed webhook secret is no longer accepted.
- ✅ **Stable URL Confirmed**: `https://www.metacoastfinancial.com/api/webhooks/google-ads/stable` is active.
- ✅ **Intelligence URL Confirmed**: `https://www.metacoastfinancial.com/api/webhooks/google-ads/intelligence` is active.
- ✅ **Clean Auth Errors**: Both endpoints gracefully return `{"ok":false,"error":{"message":"Unauthorized","code":"UNAUTHORIZED"}}` on missing/invalid secrets (no 500s).
- ✅ **Zero Secret Exposure**: No secrets appear in logs, screenshots, proof files, or this markdown document.

---

## 2. Deprecate Legacy Scripts First

To prevent overlapping data pushes or confusing logs during the transition, we must immediately pause the old scripts.

1. Go to **Google Ads > Tools and Settings > Bulk Actions > Scripts**.
2. Locate the following 4 legacy scripts.
3. Change their **Status** to **Paused** or **Disabled**:
   * `KEYWORD FEED - INTRADAY (Midday & Evening)`
   * `Keyword Intelligence Feed`
   * `KEYWORD FEED - OVERNIGHT [Reconciliation]`
   * `MCF - Google Ads Stable Feed`

*(Keep them for reference temporarily, but ensure they are paused before proceeding).*

---

## 3. Final Google Ads Scripts

Please create these exactly as provided. They use `PropertiesService` to protect the secret and only push raw facts. They contain **no** hardcoded default agents or mappings.

### A. Setup script
**Name:** `Setup: Configure CRM Webhook Properties`
*Purpose: One-time execution to securely store the secret in Google's property store.*
```javascript
function main() {
  // IMPORTANT: Replace the string below with the actual production secret before running.
  const WEBHOOK_SECRET = "REPLACE_WITH_NEW_PRODUCTION_SECRET";
  
  const properties = PropertiesService.getScriptProperties();
  properties.setProperty('CRM_WEBHOOK_SECRET', WEBHOOK_SECRET);
  properties.setProperty('CRM_WEBHOOK_URL_STABLE', 'https://www.metacoastfinancial.com/api/webhooks/google-ads/stable');
  properties.setProperty('CRM_WEBHOOK_URL_INTELLIGENCE', 'https://www.metacoastfinancial.com/api/webhooks/google-ads/intelligence');
  
  Logger.log("Properties successfully set! You can now run the sync scripts.");
}
```

### B. Stable Intraday
**Name:** `CRM Sync: Stable Intraday`
```javascript
function main() {
  const WEBHOOK_URL = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_URL_STABLE');
  const WEBHOOK_SECRET = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_SECRET');
  if (!WEBHOOK_URL || !WEBHOOK_SECRET) {
    Logger.log("Error: Missing properties. Please run the Setup Script.");
    return;
  }

  const query = `
    SELECT customer.id, campaign.id, campaign.name, ad_group.id, ad_group.name, 
           metrics.cost_micros, metrics.conversions, segments.date 
    FROM ad_group WHERE segments.date DURING TODAY
  `;

  const report = AdsApp.search(query);
  const payload = [];

  while (report.hasNext()) {
    const row = report.next();
    payload.push({
      attribution_date: row.segments.date,
      google_customer_id: row.customer.id.toString(),
      campaign_id: row.campaign.id.toString(),
      campaign_name: row.campaign.name,
      ad_group_id: row.ad_group.id.toString(),
      ad_group_name: row.ad_group.name,
      spend_attributed: row.metrics.cost_micros / 1000000,
      conversions: row.metrics.conversions
    });
  }

  if (payload.length > 0) {
    const options = { method: 'post', contentType: 'application/json', headers: { 'Authorization': 'Bearer ' + WEBHOOK_SECRET }, payload: JSON.stringify(payload), muteHttpExceptions: true };
    const res = UrlFetchApp.fetch(WEBHOOK_URL, options);
    if (res.getResponseCode() !== 200) {
      Logger.log("Error pushing data. Status: " + res.getResponseCode() + " Response: " + res.getContentText());
    } else {
      Logger.log("Intraday Stable: Pushed " + payload.length + " rows. Status: 200");
    }
  } else { Logger.log("No data found for TODAY."); }
}
```

### C. Stable Overnight / Reconciliation
**Name:** `CRM Sync: Stable Overnight`
```javascript
function main() {
  const WEBHOOK_URL = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_URL_STABLE');
  const WEBHOOK_SECRET = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_SECRET');
  if (!WEBHOOK_URL || !WEBHOOK_SECRET) {
    Logger.log("Error: Missing properties. Please run the Setup Script.");
    return;
  }

  const query = `
    SELECT customer.id, campaign.id, campaign.name, ad_group.id, ad_group.name, 
           metrics.cost_micros, metrics.conversions, segments.date 
    FROM ad_group WHERE segments.date DURING LAST_7_DAYS
  `;

  const report = AdsApp.search(query);
  const payload = [];

  while (report.hasNext()) {
    const row = report.next();
    payload.push({
      attribution_date: row.segments.date,
      google_customer_id: row.customer.id.toString(),
      campaign_id: row.campaign.id.toString(),
      campaign_name: row.campaign.name,
      ad_group_id: row.ad_group.id.toString(),
      ad_group_name: row.ad_group.name,
      spend_attributed: row.metrics.cost_micros / 1000000,
      conversions: row.metrics.conversions
    });
  }

  if (payload.length > 0) {
    const options = { method: 'post', contentType: 'application/json', headers: { 'Authorization': 'Bearer ' + WEBHOOK_SECRET }, payload: JSON.stringify(payload), muteHttpExceptions: true };
    const res = UrlFetchApp.fetch(WEBHOOK_URL, options);
    if (res.getResponseCode() !== 200) {
      Logger.log("Error pushing data. Status: " + res.getResponseCode() + " Response: " + res.getContentText());
    } else {
      Logger.log("Overnight Stable: Pushed " + payload.length + " rows. Status: 200");
    }
  } else { Logger.log("No data found for LAST_7_DAYS."); }
}
```

### D. Intelligence Intraday
**Name:** `CRM Sync: Intelligence Intraday`
```javascript
function main() {
  const WEBHOOK_URL = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_URL_INTELLIGENCE');
  const WEBHOOK_SECRET = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_SECRET');
  if (!WEBHOOK_URL || !WEBHOOK_SECRET) {
    Logger.log("Error: Missing properties. Please run the Setup Script.");
    return;
  }

  const query = `
    SELECT customer.id, campaign.id, campaign.name, ad_group.id, ad_group.name, 
           ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, 
           metrics.cost_micros, metrics.conversions, segments.date 
    FROM keyword_view WHERE segments.date DURING TODAY
  `;

  const report = AdsApp.search(query);
  const payload = [];

  while (report.hasNext()) {
    const row = report.next();
    payload.push({
      attribution_date: row.segments.date,
      google_customer_id: row.customer.id.toString(),
      campaign_id: row.campaign.id.toString(),
      campaign_name: row.campaign.name,
      ad_group_id: row.ad_group.id.toString(),
      ad_group_name: row.ad_group.name,
      keyword_id: row.adGroupCriterion.criterionId.toString(),
      keyword_text: row.adGroupCriterion.keyword.text,
      spend_attributed: row.metrics.cost_micros / 1000000,
      conversions: row.metrics.conversions
    });
  }

  if (payload.length > 0) {
    const options = { method: 'post', contentType: 'application/json', headers: { 'Authorization': 'Bearer ' + WEBHOOK_SECRET }, payload: JSON.stringify(payload), muteHttpExceptions: true };
    const res = UrlFetchApp.fetch(WEBHOOK_URL, options);
    if (res.getResponseCode() !== 200) {
      Logger.log("Error pushing data. Status: " + res.getResponseCode() + " Response: " + res.getContentText());
    } else {
      Logger.log("Intraday Intelligence: Pushed " + payload.length + " rows. Status: 200");
    }
  } else { Logger.log("No data found for TODAY."); }
}
```

### E. Intelligence Overnight / Reconciliation
**Name:** `CRM Sync: Intelligence Overnight`
```javascript
function main() {
  const WEBHOOK_URL = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_URL_INTELLIGENCE');
  const WEBHOOK_SECRET = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_SECRET');
  if (!WEBHOOK_URL || !WEBHOOK_SECRET) {
    Logger.log("Error: Missing properties. Please run the Setup Script.");
    return;
  }

  const query = `
    SELECT customer.id, campaign.id, campaign.name, ad_group.id, ad_group.name, 
           ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, 
           metrics.cost_micros, metrics.conversions, segments.date 
    FROM keyword_view WHERE segments.date DURING LAST_7_DAYS
  `;

  const report = AdsApp.search(query);
  const payload = [];

  while (report.hasNext()) {
    const row = report.next();
    payload.push({
      attribution_date: row.segments.date,
      google_customer_id: row.customer.id.toString(),
      campaign_id: row.campaign.id.toString(),
      campaign_name: row.campaign.name,
      ad_group_id: row.ad_group.id.toString(),
      ad_group_name: row.ad_group.name,
      keyword_id: row.adGroupCriterion.criterionId.toString(),
      keyword_text: row.adGroupCriterion.keyword.text,
      spend_attributed: row.metrics.cost_micros / 1000000,
      conversions: row.metrics.conversions
    });
  }

  if (payload.length > 0) {
    const options = { method: 'post', contentType: 'application/json', headers: { 'Authorization': 'Bearer ' + WEBHOOK_SECRET }, payload: JSON.stringify(payload), muteHttpExceptions: true };
    const res = UrlFetchApp.fetch(WEBHOOK_URL, options);
    if (res.getResponseCode() !== 200) {
      Logger.log("Error pushing data. Status: " + res.getResponseCode() + " Response: " + res.getContentText());
    } else {
      Logger.log("Overnight Intelligence: Pushed " + payload.length + " rows. Status: 200");
    }
  } else { Logger.log("No data found for LAST_7_DAYS."); }
}
```

---

## 4. Exact Google Ads UI Steps

1. **Access Scripts:** Log in to Google Ads. In the top menu, click **Tools and settings** (wrench icon), then under **Bulk actions**, click **Scripts**.
2. **Disable Old Scripts:** First, ensure all 4 legacy scripts listed in Section 2 are set to Disabled/Paused.
3. **Create Setup Script:** Click the **+** (New Script) button.
4. **Name it:** Change the name at the top left to `Setup: Configure CRM Webhook Properties`.
5. **Paste Code:** Delete the default `function main() {}` block and paste the **Setup Script** code from Section 3A.
6. **Set Secret:** On line 3, replace `"REPLACE_WITH_NEW_PRODUCTION_SECRET"` with the actual Phase 59 production secret.
7. **Run Setup:** Click **Preview** (or Run) at the bottom right. When prompted, click **Authorize**.
8. **Confirm Success:** Click the **Logs** tab at the bottom. You should see: `"Properties successfully set! You can now run the sync scripts."`
9. **SECURE THE SECRET:** Once the properties are set, the secret is permanently stored in the backend. **You must immediately delete the setup script** (or replace the secret back with `REPLACE_WITH_NEW_PRODUCTION_SECRET` and disable the script) so the secret is not exposed to other Google Ads users viewing the scripts UI.
10. **Create Sync Scripts:** Return to the main Scripts page. Click **+** again. Repeat this process to create the 4 exact scripts from Sections 3B, 3C, 3D, and 3E. Paste the code exactly as provided. Authorize each one when prompted.
11. **Test Intraday:** Open the newly created `CRM Sync: Stable Intraday`. Click **Run** manually.
12. **Read Logs:** Check the **Logs** tab. Success should look like: `"Intraday Stable: Pushed X rows. Status: 200"`.
13. **Set Schedules:** Return to the main Scripts list. Under the **Frequency** column for each script, click the pencil icon to assign the schedules listed in Section 5.

---

## 5. Recommended Schedules

* **CRM Sync: Stable Intraday** = Hourly
* **CRM Sync: Stable Overnight** = Daily around 4:00 AM
* **CRM Sync: Intelligence Intraday** = Hourly
* **CRM Sync: Intelligence Overnight** = Daily around 4:30 AM

*(Note: If Google Ads Scripts does not allow setting a specific half-hour block like 4:30 AM, simply set Intelligence Overnight to "Daily at 5:00 AM". The exact offset does not matter as long as Overnight runs once daily after the day closes).*

---

## 6. Manual Run Verification

After Alex manually runs `CRM Sync: Stable Intraday`, please log into the CRM and verify:
- [ ] Google Ads Script Log reads `Status: 200`.
- [ ] CRM webhook successfully received the payload (No 500 errors).
- [ ] Spend rows actively appear in the database.
- [ ] Known mapped campaigns are actively attributing to the correct agents/organizations in the CRM.
- [ ] Unknown/unmapped campaigns safely pool into the `UNALLOCATED` tab in `Marketing Analytics > Paid Media Mapping`.
- [ ] No `DEFAULT_AGENT_ID` fallback occurred for unmapped spend.
- [ ] Running the script a second time did **not** double-count spend totals.

---

## 7. Final Live Proof Request

After Alex finishes Google Ads setup and the Verification Checklist, please request the **Final Live Verification Proof**. I will generate `google_ads_live_automatic_proof.zip` containing:
- `manifest.md`
- `google_ads_script_setup_proof.json`
- `google_ads_script_schedule_proof.json`
- `stable_intraday_live_run_proof.json`
- `stable_overnight_schedule_proof.json`
- `intelligence_intraday_live_run_proof.json`
- `intelligence_overnight_schedule_proof.json`
- `webhook_live_payload_received_proof.json`
- `mapped_vs_unallocated_live_import_proof.json`
- `dedupe_live_rerun_proof.json`
- `old_scripts_disabled_proof.json`
- `network_proof.json`
- `console_proof.txt`

**Please provide the following manual screenshots for inclusion in the final proof zip:**
1. `google_ads_scripts_new_list.png`
2. `setup_script_success_logs.png`
3. `stable_intraday_status_200_logs.png`
4. `script_schedule_settings.png`
5. `old_scripts_disabled.png`
6. `crm_unmapped_spend_after_live_import.png`
7. `crm_active_mappings_after_live_import.png`

---

## 8. Final Status Rule

Phase 59 will formally lock and transition from `CRM MAPPING READY / GOOGLE ADS MANUAL SETUP REQUIRED` to **`LIVE AUTOMATIC`** ONLY when:
- New scripts are successfully pasted.
- Secret is securely configured via `PropertiesService`.
- Scripts are successfully Authorized and Scheduled.
- A manual live run succeeds (`Status: 200`).
- The CRM safely receives the exact live Google Ads payload.
- Deduplication protects against double-counting on identical reruns.
- The 4 legacy hardcoded scripts are formally disabled.
- The `google_ads_live_automatic_proof.zip` is successfully generated and signed off.
