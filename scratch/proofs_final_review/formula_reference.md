# CPA Formula Reference

* **Total Spend** = SUM(`spend_amount`) from `paid_media_spend_rows` where classification = PAID_MEDIA_GOOGLE_ADS
* **Qualified Calls** = Count of reconstructed sessions where `answered = true` AND `duration >= 60s` AND `source = PAID_MEDIA_GOOGLE_ADS`
* **Cost Per Qualified Call (CPQC)** = Total Spend / Qualified Calls

Once Identity is approved:
* **Agent Allocated Spend** = (Agent's Qualified Calls) * CPQC
* **Agent CPA** = Agent Allocated Spend / (Agent's Matched Sold Policies)
* **Carrier CPA** = (Carrier's Qualified Calls * CPQC) / (Carrier's Matched Sold Policies)
