import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { emitSystemEvent } from '@/lib/services/event.service';

export const dynamic = 'force-dynamic';


export async function POST(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (user.role !== 'MANAGER' && user.role !== 'ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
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
             return NextResponse.json({ ok: false, error: { message: 'Invalid force action', code: 'VALIDATION_ERROR' } }, { status: 400 });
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
        
        const result = await pool.query(queryStr, bindings);

        if (result.rowCount === 0) return NextResponse.json({ ok: false, error: { message: 'Candidate not found', code: 'NOT_FOUND' } }, { status: 404 });

        await emitSystemEvent({
            event_type: 'ADMIN_OVERRIDE',
            entity_type: 'RECRUITING_CANDIDATE',
            entity_id: params.id,
            user_id: user.id,
            payload: { override_type: queryType, details: dto.payload }
        });

        return NextResponse.json({ ok: true, data: result.rows[0] });

    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}