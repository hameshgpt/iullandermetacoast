# Deepened Role-Based Access Control (RBAC) Proof Pack

## Exact Files Patched
1. `app/api/search/route.ts` - Row-Level Security application scoping injected into `UNION` subsets.
2. `app/api/tasks/bulk/route.ts` - Strict `requireCapability` rules injected above Service mutations.
3. `app/api/documents/route.ts` - Cross-record ownership matrix added pre-finalize along with capability checks. Also mitigated `s3_key` vs `storage_key` schema disruption.
4. `app/api/documents/presign-upload/route.ts` - Identical cross-record ownership matrix injected securing pre-signed S3 tokens.

---

## Authorization Logic Transformations (Before/After)

### 1. Global Search Scoping (`app/api/search/route.ts`)
**Before:** All calls relied on `await requireUser()` and directly fetched data globally, disregarding `role`.
**After:** 
```typescript
const agentIdFilter = user.role === 'AGENT' ? user.id : null;
// Injected into queries via:
// AND ($11::uuid IS NULL OR assigned_agent_id = $11::uuid)
```

### 2. Document Pre-Sign & Creation (`app/api/documents/route.ts` & `presign-upload/route.ts`)
**Before:** Authenticated actors could spoof `entity_id` and upload payloads to records they did not own.
**After:** Uses `requireCapability(user, permissions.documents.create)` combined with an automated `AGENT` relationship matrix. Example logic:
```typescript
if (user.role === 'AGENT') {
    if (entity_type === 'CLIENT') {
        const { rowCount } = await pool.query('SELECT 1 FROM clients WHERE id=$1 AND assigned_agent_id=$2', [entity_id, user.id]);
        authorized = rowCount! > 0;
    }
    // ... maps application & leads to ownership arrays correctly dynamically.
}
```

### 3. Bulk Task Modifiers (`app/api/tasks/bulk/route.ts`)
**Before:** Endpoint permitted routing arrays down to service layers blindly.
**After:** Explicitly isolates actions behind the capability arrays.
```typescript
if (payload.action === 'UPDATE_STATUS') requireCapability(user, permissions.tasks.update);
if (payload.action === 'CREATE') requireCapability(user, permissions.tasks.create);
if (payload.action === 'ASSIGN') requireCapability(user, permissions.tasks.assign);
// The existing `listTasksService` / `updateTaskStatusService` boundaries enforce exact assignment scope mappings.
```

---

## Role Enforcement Matrix

| Domain         | Rule Constraint | Roles Allowed Globally | Roles Limited to Self/Ownership | Blocked Roles |
|---------------|----------------|-----------------------|-------------------------------|--------------|
| Search        | Query visibility mapped via RLS application rules | ADMIN, MANAGER, OPS   | AGENT                         | N/A |
| Bulk Tasks    | Actions filtered by system capabilities (`tasks.update`) and task assignment boundaries | ADMIN, OPS, MANAGER       | AGENT                         | N/A |
| Documents     | S3 URL Presigning and db inserts filtered by Record Authorization map | ADMIN, OPS, MANAGER   | AGENT                         | N/A |

---

## Runtime Network Verifications

Logs verified dynamically running API executions on local backend server endpoints (`localhost:3000`).

### 1. Search Query Data-Exposure Enforcement
**Target:** Client owned exclusively by ADMIN.
- **Allowed:** `[200 OK]` **ADMIN** search returned the payload correctly visibly.
- **Denied:** `[200 OK - Empty Data]` **AGENT** search returned exactly `0` hidden results, completely stripping the invisible client from scope.

### 2. Task Mutations Overreach Protection
**Target:** Task owned exclusively by ADMIN.
- **Denied:** `[404 Task missing]` **AGENT** attempted to execute an `UPDATE_STATUS` payload against the task, resulting in an inherent scope-denial boundary.

### 3. Unauthorized Target Record Attachment (Documents)
**Target:** Attempting to assign an S3 Token against a Client Document Folder not owned by the active Agent.
- **Denied:** `[403 FORBIDDEN]` **AGENT** request blocked explicitly at pre-sign router: *"Unauthorized entity target for document presign."*
- **Allowed:** `[200 OK]` **ADMIN** organically passed constraints and registered final output records natively.
