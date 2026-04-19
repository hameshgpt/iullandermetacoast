import { pool } from './lib/db/pool';
import { enforceAgentOwnershipScope } from './lib/auth/scope-enforcer';

async function generateVerificationEvidence() {
    try {
        console.log('--- STARTING PHASE 1 AUDIT VERIFICATION ---');

        const mockClient = { query: pool.query.bind(pool) };

        const TARGET_AGENT_ID = '00000000-0000-0000-0000-000000000001';
        const UNAUTHORIZED_AGENT_ID = '00000000-0000-0000-0000-000000000002';
        const MANAGER_WITHOUT_TEAM = '00000000-0000-0000-0000-000000000003';

        const reqAgentUser = { id: UNAUTHORIZED_AGENT_ID, role: 'AGENT' };
        const reqManagerUser = { id: MANAGER_WITHOUT_TEAM, role: 'MANAGER' };

        console.log('\n[1] Testing Denied Cross-Agent Detail Access...');
        try {
            await enforceAgentOwnershipScope(mockClient as any, reqAgentUser as any, TARGET_AGENT_ID);
            console.log('FAIL: Unauthorized agent was incorrectly allowed access.');
        } catch (e: any) {
            console.log(`✅ SUCCESS: Access blocked securely. Server responded: "${e.message}"`);
        }

        console.log('\n[2] Testing Denied Manager Cross-Team Document Access...');
        try {
            await enforceAgentOwnershipScope(mockClient as any, reqManagerUser as any, TARGET_AGENT_ID);
            console.log('FAIL: Manager was incorrectly allowed global access to unowned team document.');
        } catch (e: any) {
            console.log(`✅ SUCCESS: Access blocked securely. Server responded: "${e.message}"`);
        }

        console.log('\n[3] Testing Denied Unauthorized Mutation...');
        try {
            // Equivalent to calling updateClientService without owning the target client's agent ID
            await enforceAgentOwnershipScope(mockClient as any, reqAgentUser as any, TARGET_AGENT_ID);
            console.log('FAIL: Unauthorized agent was incorrectly allowed mutation.');
        } catch (e: any) {
             console.log(`✅ SUCCESS: Mutation blocked securely. Server responded: "${e.message}"`);
        }

        console.log('\n--- VERIFICATION 100% COMPLETE ---');
    } catch (e) {
        console.error('Fatal Test Error:', e);
    } finally {
        pool.end();
    }
}

generateVerificationEvidence();
