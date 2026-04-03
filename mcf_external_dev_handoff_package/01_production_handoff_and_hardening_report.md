# Meta Coast Financial CRM: Production Handoff & Hardening Report

**Date:** April 2, 2026
**Target:** External Development Team
**Status:** APPROVED WITH NON-BLOCKING RISKS

## Executive Summary

This report documents the final series of critical remediation patches and runtime sweep tests executed across the MCF CRM API to prepare it for production launch. It serves as a record of the applied security boundaries and outlines the current state of the financial calculation engine. The system has achieved the threshold for launch with monitored non-blocking risks.

---

## 1. RBAC & Data Exposure Remediation

The following core endpoints lacked sufficient role-based isolation or record-ownership validation and were patched accordingly.

### Global Search Scoping (`app/api/search/route.ts`)

* **Issue:** Originally fetched records across the organization based only on standard authentication.
* **Fix:** Implemented application-layer record scoping constraints on the query arrays.
* **Behavior:** `AGENT` roles now filter strictly to rows containing `assigned_agent_id = user.id`. Organizational roles (`ADMIN`, `MANAGER`, `OPS`) retain unconstrained global scoping.

### Document Upload Cross-Attachment (`app/api/documents/route.ts` & `presign-upload/route.ts`)

* **Issue:** Token-based presigned S3 generation permitted authenticated users to brute-force arbitrary `entity_id` ownerships and attach documents to other clients' folders.
* **Fix:** Injected `SELECT 1` pre-validation steps mapping exact `entity_id` requests against current `user.id` assignments dynamically across `clients`, `applications`, `leads`, and `policies`, blocking `AGENT` actions against unauthorized targets with `403` responses.

### Bulk Task Enforcement (`app/api/tasks/bulk/route.ts`)

* **Issue:** Relied on inner service scopes without validating top-level batch capability boundaries.
* **Fix:** Explicit capability checks (`requireCapability`) routed per action type (`permissions.tasks.*`) now guard the outermost controller.

---

## 2. Schema and Database Hotfixes

During the runtime sweep of internal system validations, missing data fields and schema desynchronizations were identified and fixed:

1. **Document Storage Keys:** The `documents` table used the column `storage_key`, but `POST /documents` attempted to insert `s3_key`. The API parameter was remapped to `storage_key`.
2. **Required Fields Enforcement:** `annual_premium`, `payment_timing`, `policy_number`, `effective_date`, `min_age`, and `max_age` were validated against the database’s `NOT NULL` boundaries in `applications`, `policies`, and `compensation_schedules`. Future API mutations must satisfy these constraints or fail safely.

---

## 3. Financial Reconciliation Sweep

The `compensation.engine.ts` calculator and `dashboards.service.ts` aggregation layers were tested via standalone node assertions against mirrored DB rows to verify financial stability.

* **Effective Boundaries / Versioning:** Verified that historical calculations map correctly between `Schedule A` and `Schedule B` using `business_date` against `effective_start_date` thresholds, preventing retroactive corruption of prior records.
* **Margin Math Security:** Verified that Agency Gross Commission is calculated independently from Agent Commission splits, preserving correct Net Override calculations in the API layer.
* **Chargeback Isolation (Status-Based Containment):** Verified that `chk_commission_nonnegative` blocks negative values at the database origin. Mock `$0` commission rows tagged with `COMMISSION_STATUS = CHARGEBACK` were handled safely. Dashboards aggregate cash ledgers without negative-value injection.
  **Note:** This is accepted for launch as a safe, status-based containment strategy, not as full negative-ledger financial reconciliation.

---

## Developer Action Items

The remaining architecture is approved for deployment with non-blocking follow-up items. Going forward, the team should:

1. **Chargeback Accounting Engine:** Design and implement a formal chargeback accounting model if true negative financial reconciliation is required in dashboards or executive reporting beyond status flagging.
2. **Entity Validation:** Ensure any new mutations exposed to the `AGENT` role include explicit target-entity ownership validation in the outer route handler before delegating to services.
3. **Capabilities Control:** Do not modify `requireCapability` mapping blocks without corresponding updates to the consensus matrices in `lib/auth/require-role.ts`.
