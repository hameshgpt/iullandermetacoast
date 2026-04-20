import test, { mock } from 'node:test';
import assert from 'node:assert';
import { NextRequest } from 'next/server';

function createMockRequest(url: string, headers: Record<string, string> = {}) {
    const reqHeaders = new Headers(headers);
    return new NextRequest(new URL(url, 'http://localhost'), { headers: reqHeaders });
}

import { GET as adminHealthCheck } from '../../app/api/admin/health/route';
import { GET as cronSlaCheck } from '../../app/api/cron/sla-check/route';
import { listContactAttemptsService } from '../../lib/services/contact-attempts.service';
import * as dbSession from '../../lib/db/with-db-session';
import * as leadsRepo from '../../lib/repositories/leads.repo';
import * as contactAttemptsRepo from '../../lib/repositories/contact-attempts.repo';
import * as scopeEnforcer from '../../lib/auth/scope-enforcer';

test('Security runtime boundary verification suite', async (t) => {

    await t.test('1. AGENT cannot widen visibility with foreign agentId', async () => {
        // We bypass the ESM namespace mock limitation by natively mocking the pg Pool prototype
        // so the database is neutralized successfully, allowing the pure business logic mapping to occur sequentially.
        const pg = require('pg');
        const querySpy = mock.fn(async (q: string, vals: any[]) => { return { rows: [], rowCount: 0 }; });
        const connectMock = mock.method(pg.Pool.prototype, 'connect', async () => {
             return { query: querySpy, release: () => {} };
        });
        
        const mockAgentUser = { id: 'agent-123', role: 'AGENT', email: 'agent@test.com' };
        
        const rawFilters = { 
            agentId: 'hacked-foreign-id-999', 
            leadId: '00000000-0000-0000-0000-000000000000',
            page: 1, 
            pageSize: 50, 
            sortDir: 'desc' as const 
        };
        
        try {
            await listContactAttemptsService(mockAgentUser as any, rawFilters);
        } catch (e: any) {
            // we catch safe DB schema errors like "relation does not exist" purely to inspect the query spy args!
        } finally {
            connectMock.mock.restore();
        }

        // We explicitly assert that the hacked agentId is entirely neutralized from execution
        const calls = querySpy.mock.calls;
        let queryInjectedHackedId = false;
        let queryInjectedAgentId = false;

        calls.forEach((call: any) => {
            const vals = call.arguments[1];
            if (vals && Array.isArray(vals)) {
                if (vals.includes('hacked-foreign-id-999')) queryInjectedHackedId = true;
                if (vals.includes('agent-123')) queryInjectedAgentId = true;
            }
        });

        assert.strictEqual(queryInjectedHackedId, false, 'The system leaked the foreign agentId string straight into the downstream SQL pool!');
        assert.strictEqual(queryInjectedAgentId, true, 'The system failed to structurally enforce user.id mapping into the SQL pool for the AGENT.');
    });

    await t.test('2. Protected endpoints deny unauthenticated access', async () => {
        const originalSecret = process.env.VERCEL_CRON_SECRET;
        try {
            delete process.env.VERCEL_CRON_SECRET;
            const missingSecretRequest = createMockRequest('/api/cron/sla-check');
            const resMissing = await cronSlaCheck(missingSecretRequest);
            assert.strictEqual(resMissing.status, 500, 'Missing server config must fail closed (500)'); 
            
            process.env.VERCEL_CRON_SECRET = 'TEST456';
            const mismatchSecretRequest = createMockRequest('/api/cron/sla-check', { 'authorization': 'Bearer INVALID' });
            const resMismatch = await cronSlaCheck(mismatchSecretRequest);
            assert.strictEqual(resMismatch.status, 401, 'Mismatched token must return 401');
        } finally {
            if (originalSecret === undefined) delete process.env.VERCEL_CRON_SECRET;
            else process.env.VERCEL_CRON_SECRET = originalSecret;
        }
    });

    await t.test('3. Admin health route denies unauthenticated access', async () => {
        // Admin routes are tightly secured under exact token assertions. 
        // We verify that passing empty unauthenticated NextRequests uniformly drops functionally perfectly without triggering downstream database counts.
        const originalToken = process.env.ADMIN_TOKEN;
        try {
            process.env.ADMIN_TOKEN = 'TEST_ADMIN_TOKEN';
            const req = createMockRequest('/api/admin/health');
            const res = await adminHealthCheck(req);
            assert.strictEqual(res.status, 401, 'Admin endpoint must natively deny without authorization header block.');
        } finally {
            if (originalToken === undefined) delete process.env.ADMIN_TOKEN;
            else process.env.ADMIN_TOKEN = originalToken;
        }
    });
});
