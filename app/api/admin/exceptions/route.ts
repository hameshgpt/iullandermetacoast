import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }

        const stats = {
            unassignedCandidates: 0,
            untouchedNew: 0,
            staleQualified: 0,
            staleLicensing: 0,
            disabledOwners: 0
        };

        const { rows } = await pool.query(`
            SELECT 
                id, stage, assigned_recruiter_id, updated_at, created_at,
                (SELECT (status = 'ACTIVE') FROM users WHERE id = c.assigned_recruiter_id) as owner_active
            FROM recruiting_candidates c
            WHERE status != 'CONVERTED_TO_AGENT' AND stage != 'REJECTED' AND stage != 'ACTIVE'
        `);

        rows.forEach(row => {
            const daysSinceCreated = (Date.now() - new Date(row.created_at).getTime()) / (1000 * 60 * 60 * 24);
            const daysSinceStage = row.updated_at ? (Date.now() - new Date(row.updated_at).getTime()) / (1000 * 60 * 60 * 24) : daysSinceCreated;

            if (!row.assigned_recruiter_id) stats.unassignedCandidates++;
            if (row.owner_active === false) stats.disabledOwners++;
            
            if (row.stage === 'NEW' && daysSinceCreated > 2) stats.untouchedNew++;
            if (row.stage === 'QUALIFIED' && daysSinceStage > 7) stats.staleQualified++;
            if (row.stage === 'AWAITING_LICENSING' && daysSinceStage > 14) stats.staleLicensing++;
        });

        // Add additional queries for clients/policies ownership here when those tables are wired up fully natively perfectly

        return NextResponse.json({ ok: true, stats });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
