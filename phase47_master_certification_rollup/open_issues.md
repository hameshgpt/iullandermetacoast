# Open Operational Issues

The compensation engine, RBAC matrices, and application logic are structurally complete. However, the system relies on external infrastructure that is currently restricted.

### 1. SES Production Access Required
**Origin:** Phase 41
**Status:** OPEN (Operational Blocker)
**Description:** The application reliably dispatches invite emails via the internal `SEND_EMAIL` job queue, and integration with AWS SES is functional. However, the AWS SES account remains in the **Sandbox**.
**Impact:** Arbitrary external users (new agents, managers) cannot be successfully invited to the platform unless their specific email address is manually verified in the AWS Console.
**Resolution Path:** A formal production access request must be submitted to AWS Support detailing the transactional nature of our user onboarding emails. (See `ses_production_access_status.md` for details).
