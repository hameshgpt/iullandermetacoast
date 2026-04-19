import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { emitSystemEvent } from '@/lib/services/event.service';

export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'MANAGER', 'RECRUITER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const client = await pool.connect();
        try {
            const { rows } = await client.query(
                'SELECT id, sla_status, is_locked, owner_user_id, stage FROM recruiting_candidates WHERE id = $1',
                [params.id]
            );
            if (!rows.length) {
                return NextResponse.json({ ok: false, error: { message: 'Candidate not found', code: 'NOT_FOUND' } }, { status: 404 });
            }

            const candidate = rows[0];

            // Only owner or admin/manager can resolve
            if (candidate.owner_user_id && candidate.owner_user_id !== user.id && user.role !== 'ADMIN' && user.role !== 'MANAGER') {
                return NextResponse.json({ ok: false, error: { message: 'Only the owner or leadership can resolve an SLA breach.', code: 'FORBIDDEN' } }, { status: 403 });
            }

            if (candidate.sla_status !== 'BREACHED') {
                return NextResponse.json({ ok: false, error: { message: 'Candidate is not in a breached SLA state.', code: 'INVALID_STATE' } }, { status: 409 });
            }

            // Clear the lock: reset sla_status, clear is_locked, update last_contacted_at and stage_changed_at
            await client.query(
                `UPDATE recruiting_candidates 
                 SET sla_status = 'HEALTHY', escalation_level = 'NONE', is_locked = FALSE, 
                     last_contacted_at = NOW(), stage_changed_at = NOW(), last_action_by_user_id = $1, last_action_at = NOW()
                 WHERE id = $2`,
                [user.id, params.id]
            );

            // Emit SLA_RESOLVED event
            await emitSystemEvent({
                event_type: 'SLA_RESOLVED',
                entity_type: 'RECRUITING_CANDIDATE',
                entity_id: params.id,
                user_id: user.id,
                payload: { previous_status: candidate.sla_status, resolved_by: user.role }
            });

            return NextResponse.json({ ok: true, message: 'SLA breach resolved. Record unlocked.' });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred') } }, { status: 500 });
    }
}