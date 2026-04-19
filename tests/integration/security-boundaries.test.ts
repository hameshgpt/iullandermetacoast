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
        // 1. Setup mocks isolating the DB layer entirely from the logic execution
        const sessionMock = mock.method(dbSession, 'withDbSessionContext', async (user: any, work: any) => {
            return work({} as any); // mock PoolClient
        });
        
        const leadMock = mock.method(leadsRepo, 'getLeadById', async () => {
            return { id: '00000000-0000-0000-0000-000000000000', assigned_agent_id: 'agent-123' };
        });

        const scopeMock = mock.method(scopeEnforcer, 'enforceAgentOwnershipScope', async () => {
             return; // Success
        });

        const fetchMock = mock.method(contactAttemptsRepo, 'fetchContactAttemptsList', async (client: any, filters: any) => {
            return { items: [], total: 0 };
        });

        const mockAgentUser = { id: 'agent-123', role: 'AGENT', email: 'agent@test.com' };
        
        // Pass a fully valid shape
        const rawFilters = { 
            agentId: 'hacked-foreign-id-999', 
            leadId: '00000000-0000-0000-0000-000000000000',
            page: 1, 
            pageSize: 50, 
            sortDir: 'desc' as const 
        };
        
        try {
            await listContactAttemptsService(mockAgentUser as any, rawFilters);
            assert.strictEqual(fetchMock.mock.callCount(), 1, 'Fetch was not natively called.');
            
            // Extract the filters that were ultimately passed to the repository successfully
            const providedFilters = fetchMock.mock.calls[0].arguments[1] as any;
            assert.notStrictEqual(providedFilters.agentId, 'hacked-foreign-id-999', 'Foreign agentId string was passed natively.');
            assert.strictEqual(providedFilters.agentId, 'agent-123', 'Did not strictly override with the users own internal id.');
        } finally {
            sessionMock.restore();
            leadMock.restore();
            scopeMock.restore();
            fetchMock.restore();
        }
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
        const req = createMockRequest('/api/admin/health');
        const res = await adminHealthCheck(req);
        assert.strictEqual(res.status, 401, 'Admin endpoint must natively deny without authorization header block.');
    });
});
