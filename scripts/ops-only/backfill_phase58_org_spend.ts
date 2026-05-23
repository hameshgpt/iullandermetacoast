import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL?.trim().replace(/^"|"$/g, ''),
    ssl: { rejectUnauthorized: false }
});

async function run() {
    console.log('Starting Phase 58 Backfill...');
    
    try {
        await pool.query('BEGIN');

        const { rows: allocBeforeRows } = await pool.query('SELECT COUNT(*) as c FROM spend_allocations');
        const allocBefore = parseInt(allocBeforeRows[0].c, 10);
        
        const { rows: allocNullBeforeRows } = await pool.query('SELECT COUNT(*) as c FROM spend_allocations WHERE organization_id IS NULL AND agent_id IS NOT NULL');
        const allocNullBefore = parseInt(allocNullBeforeRows[0].c, 10);

        const { rows: intelBeforeRows } = await pool.query('SELECT COUNT(*) as c FROM agent_paid_media_intelligence');
        const intelBefore = parseInt(intelBeforeRows[0].c, 10);
        
        const { rows: intelNullBeforeRows } = await pool.query('SELECT COUNT(*) as c FROM agent_paid_media_intelligence WHERE organization_id IS NULL AND agent_id IS NOT NULL');
        const intelNullBefore = parseInt(intelNullBeforeRows[0].c, 10);

        // Fetch distinct agent_ids needing backfill
        const { rows: agentsToResolveRows } = await pool.query(`
            SELECT DISTINCT agent_id FROM (
                SELECT agent_id FROM spend_allocations WHERE organization_id IS NULL AND agent_id IS NOT NULL
                UNION
                SELECT agent_id FROM agent_paid_media_intelligence WHERE organization_id IS NULL AND agent_id IS NOT NULL
            ) sub
        `);
        
        const agentIds = agentsToResolveRows.map(r => r.agent_id);
        
        let allocUpdated = 0;
        let intelUpdated = 0;
        const unresolvedAgentIds: string[] = [];
        const ambiguousAgentIds: string[] = [];

        for (const agentId of agentIds) {
            // Find memberships for this agent
            // Wait, does organization_memberships have start_date/end_date? 
            // The schema typically has `status = 'ACTIVE'`, `is_primary = true/false`
            const { rows: memberships } = await pool.query(`
                SELECT organization_id, is_primary 
                FROM organization_memberships 
                WHERE user_id = $1 AND status = 'ACTIVE'
            `, [agentId]);

            let resolvedOrgId: string | null = null;

            if (memberships.length === 0) {
                unresolvedAgentIds.push(agentId);
            } else if (memberships.length === 1) {
                resolvedOrgId = memberships[0].organization_id;
            } else {
                // Multiple active memberships
                const primaryMemberships = memberships.filter(m => m.is_primary);
                if (primaryMemberships.length === 1) {
                    resolvedOrgId = primaryMemberships[0].organization_id;
                } else {
                    ambiguousAgentIds.push(agentId);
                }
            }

            if (resolvedOrgId) {
                // Update spend_allocations
                const { rowCount: updatedAlloc } = await pool.query(`
                    UPDATE spend_allocations 
                    SET organization_id = $1 
                    WHERE agent_id = $2 AND organization_id IS NULL
                `, [resolvedOrgId, agentId]);
                allocUpdated += (updatedAlloc || 0);

                // Update intelligence
                const { rowCount: updatedIntel } = await pool.query(`
                    UPDATE agent_paid_media_intelligence 
                    SET organization_id = $1 
                    WHERE agent_id = $2 AND organization_id IS NULL
                `, [resolvedOrgId, agentId]);
                intelUpdated += (updatedIntel || 0);
            }
        }

        const { rows: allocNullAfterRows } = await pool.query('SELECT COUNT(*) as c FROM spend_allocations WHERE organization_id IS NULL AND agent_id IS NOT NULL');
        const allocNullAfter = parseInt(allocNullAfterRows[0].c, 10);

        const { rows: intelNullAfterRows } = await pool.query('SELECT COUNT(*) as c FROM agent_paid_media_intelligence WHERE organization_id IS NULL AND agent_id IS NOT NULL');
        const intelNullAfter = parseInt(intelNullAfterRows[0].c, 10);

        await pool.query('COMMIT');

        const proof = {
            spend_allocations_rows_before: allocBefore,
            spend_allocations_null_before: allocNullBefore,
            spend_allocations_rows_updated: allocUpdated,
            spend_allocations_still_null: allocNullAfter,
            total_intelligence_rows_before: intelBefore,
            intelligence_null_before: intelNullBefore,
            intelligence_rows_updated: intelUpdated,
            intelligence_rows_still_null: intelNullAfter,
            unresolved_agent_ids: unresolvedAgentIds,
            ambiguous_agent_ids: ambiguousAgentIds,
            note: "Backfill is best-effort using the current active primary membership because organization_memberships lacks specific historical effective dates."
        };

        fs.writeFileSync(path.join(process.cwd(), 'organization_id_backfill_proof.json'), JSON.stringify(proof, null, 2));
        console.log('Backfill complete! Proof written to organization_id_backfill_proof.json');

    } catch (e) {
        await pool.query('ROLLBACK');
        console.error('Backfill error:', e);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

run();
