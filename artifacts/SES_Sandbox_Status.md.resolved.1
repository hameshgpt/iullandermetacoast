# SES Sandbox Status & Production Access Plan

## Current Status
- **Verified Sender Domain:** `metacoastfinancial.com` (DKIM, SPF, DMARC fully aligned)
- **Verified Test Recipient:** The developer/admin email addresses used during testing phases.
- **Last Successful Message:** Logged during Phase 42 invite authority tests (e.g., `SEND_EMAIL` job executed successfully for authorized intra-agency invites).

## AWS SES Sandbox Limitations
While in the SES Sandbox, the CRM is restricted to:
- Sending a maximum of 200 emails per 24-hour period.
- A maximum send rate of 1 email per second.
- **Critical Blocker:** We can only send emails *to* verified email addresses or domains. Arbitrary new agents and managers invited by agency owners cannot receive their invite emails until we are moved out of the sandbox.

## AWS Production Access Request Steps
To enable the live agency invite flows, an AWS SES Production Access request must be filed through the AWS Support Center.

### Required Submission Details
1. **Mail Type:** Transactional
2. **Website URL:** `https://www.metacoastfinancial.com`
3. **Use-Case Description (Exact Wording to Submit):**
   > Transactional CRM emails for user invitations, account onboarding, authentication/password flows, and operational account notices for users invited into our own insurance brokerage CRM. No purchased lists, no cold marketing, no bulk promotional campaigns.
4. **Bounce/Complaint Handling:** Outline that we will configure AWS SES bounce and complaint tracking via SNS notifications so invalid or complaining recipient addresses can be automatically suspended or flagged.

## Post-Approval Validation Plan
Once AWS grants production access, we will perform the following validation:
1. Trigger a live invite to a non-verified, external email address (e.g., a standard Gmail or iCloud address).
2. Verify delivery success via the SES Console and the application `job_queue`.
3. Verify that the email does not land in the spam folder by running a standard deliverability inbox-placement test.
