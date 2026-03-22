import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { sql } from '@/lib/db/vercel-mock';
import { emitSystemEvent } from '@/lib/services/event.service';

export async function POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'MANAGER' && user.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const dto = await request.json();
        // { action: 'FORCE_STAGE' | 'OVERRIDE_SLA' | 'TAKE_OWNERSHIP', payload: any }
        
        const updates = [];
        const bindings: any[] = [];
        let queryType = '';
        
        if (dto.action === 'FORCE_STAGE') {
            updates.push(`stage = $1, stage_changed_at = NOW()`);
            bindings.push(dto.payload.stage);
            queryType = 'ADMIN_OVERRIDE_FORCE_STAGE';
        } else if (dto.action === 'OVERRIDE_SLA') {
            updates.push(`sla_status = 'HEALTHY', escalation_level = 'NONE', is_locked = FALSE`); // artificially health-wash it
            queryType = 'ADMIN_OVERRIDE_SLA';
        } else if (dto.action === 'TAKE_OWNERSHIP') {
             updates.push(`owner_user_id = $1, assigned_recruiter_id = $1`);
             bindings.push(user.id);
             queryType = 'ADMIN_OVERRIDE_OWNERSHIP';
        } else {
             return NextResponse.json({ error: 'Invalid force action' }, { status: 400 });
        }
        
        if (updates.length > 0) {
            updates.push(`last_action_by_user_id = $${bindings.length + 1}, last_action_at = NOW(), updated_at = NOW()`);
            bindings.push(user.id);
        }

        const queryStr = `
            UPDATE recruiting_candidates 
            SET ${updates.join(', ')} 
            WHERE id = $${bindings.length + 1} RETURNING *
        `;
        bindings.push(params.id);
        
        const rawPool = (sql as any).pool || sql;
        const result = await rawPool.query(queryStr, bindings);

        if (result.rowCount === 0) return NextResponse.json({ error: 'Candidate not found' }, { status: 404 });

        await emitSystemEvent({
            event_type: 'ADMIN_OVERRIDE',
            entity_type: 'RECRUITING_CANDIDATE',
            entity_id: params.id,
            actor_user_id: user.id,
            payload: { override_type: queryType, details: dto.payload }
        });

        return NextResponse.json({ candidate: result.rows[0] });

    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
