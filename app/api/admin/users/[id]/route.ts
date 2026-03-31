import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import bcrypt from 'bcryptjs';
import { emitSystemEvent } from '@/lib/services/event.service';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
    try {
        const admin = await requireUser();
        if (admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Only Admins can modify users manually' }, { status: 403 });
        }

        const body = await req.json();
        const { is_active, role, reset_password } = body;
        
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const { rows: current } = await client.query('SELECT role, (status = \'ACTIVE\') as is_active FROM users WHERE id = $1', [params.id]);
            if (!current.length) throw new Error('User not found');
            const currentUser = current[0];

            if (is_active !== undefined && is_active !== currentUser.is_active) {
                const targetStatus = is_active ? 'ACTIVE' : 'SUSPENDED';
                const disabled_reason = is_active ? null : (body.disabled_reason || 'Disabled by Admin');
                await client.query(
                    'UPDATE users SET status = $1, is_active = $2, disabled_reason = $3, disabled_at = CASE WHEN $2 THEN NULL ELSE NOW() END WHERE id = $4',
                    [targetStatus, is_active, disabled_reason, params.id]
                );
                await emitSystemEvent({
                    event_type: is_active ? 'USER_REACTIVATED' : 'USER_DISABLED',
                    entity_type: 'USER',
                    entity_id: params.id,
                    user_id: admin.id,
                    payload: { reason: disabled_reason }
                }, client);
            }

            if (role !== undefined && role !== currentUser.role) {
                const validRoles = ['AGENT', 'MANAGER', 'OPS', 'ADMIN', 'RECRUITER'];
                if (validRoles.includes(role)) {
                    await client.query('UPDATE users SET role = $1 WHERE id = $2', [role, params.id]);
                    await emitSystemEvent({
                        event_type: 'USER_ROLE_CHANGED',
                        entity_type: 'USER',
                        entity_id: params.id,
                        user_id: admin.id,
                        payload: { from: currentUser.role, to: role }
                    }, client);
                }
            }
            
            if (reset_password) {
                const newHash = await bcrypt.hash(reset_password, 10);
                await client.query('UPDATE users SET password_hash = $1, session_version = session_version + 1 WHERE id = $2', [newHash, params.id]);
                // Session version bump automatically logs them out forcing new login cleanly explicitly
            }

            await client.query('COMMIT');
            return NextResponse.json({ success: true });
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }

    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: e.status || 500 });
    }
}
