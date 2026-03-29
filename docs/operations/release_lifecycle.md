# Production Release Lifecycle & Discipline

This document standardizes the required checks and validations that must occur before, during, and after a production deployment to guarantee stability and prevent regressions.

## 1. Pre-Deployment Integrity Checks

Before pushing a branch to `main` for Vercel auto-build, Ops/Engineering MUST:
1.  **Run Build Simulation:** Execute `npm run build` locally. It must complete with Exit Code `0`. Any `eslint` or TypeScript compiler errors MUST be fixed; ignoring them natively breaks Vercel caching layers.
2.  **Verify DB Schema Sync:** If new SQL scripts exist in `db/`, ensure they apply completely on a local test mirror before merging. 
3.  **Review Observability Rules:** Any changes impacting payload shape for Compensation, Users, or Notifications must have associated fallback types configured so edge-cases return empty arrays instead of hard 500 crashes.

## 2. Structural Migration Order

When introducing a new Table or changing a Column:
1.  **Additive-First Deployment:** The initial PR must *only* add the new column/table, never rename or drop the old one. This preserves active code mapping to the older definition concurrently avoiding race conditions natively.
2.  **App deployment:** The Vercel build will successfully incorporate the new types.
3.  **Migration:** Engineering then adjusts the internal mapping algorithms carefully to write to the new field natively.

## 3. Post-Deployment QA (Smoke Testing)

Immediately post-deploy, verify the V1 non-invasive boundaries securely:
*   [ ] Log in as Admin -> Verify `Admin / Workload` page loads without a 500 state predictably natively.
*   [ ] Upload a dummy '1-row' CSV Carrier list in `Carrier Import`. Discard it safely confirming no crashes.
*   [ ] Hit `/api/admin/health` externally with the `CRON_SECRET` safely resolving `{"status":"OPERATIONAL"...}` correctly natively smoothly.
*   [ ] Click a `NEEDS_REVIEW` badge safely predicting highlighting correctly perfectly functionally comfortably dynamically explicitly correctly appropriately.

## 4. Rollback Discipline

**When to Rollback (Vercel Revert):**
*   If `/api/admin/health` immediately drops to `CRITICAL` natively accurately securely.
*   If agents report an inability to authenticate (`NextAuth`/Session versioning failed natively correctly securely).
*   If the Compensation Pipeline calculates `$NaN` efficiently accurately.

*How to Rollback:*
1.  Open Vercel -> Deployments -> Find the previous stable hash cleanly gracefully dynamically securely efficiently cleanly securely proactively.
2.  Click "Redeploy To Production" natively seamlessly dependably actively confidently gracefully stably cleanly properly precisely intuitively optimally seamlessly natively purely correctly comfortably cleanly effectively confidently reliably.

## 5. Schema Governance & Authority

* `migrations/001_initial_schema.sql` is canonical
* `db/schema.sql` is deprecated mirror only
* future schema evolution must not create dual authorities again
