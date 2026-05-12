import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    const client = await pool.connect();
    try {
        const user = await requireUser();
        const body = await request.json();
        const commissionId = params.id;
        
        const { rows: commissions } = await client.query(`SELECT reconciliation_status, organization_id, has_discrepancy, confirmed_commission_amount FROM policy_commissions WHERE id = $1`, [commissionId]);
        if (commissions.length === 0) return NextResponse.json({ ok: false, error: { message: 'Commission record not found' } }, { status: 404 });
        
        const commRecord = commissions[0];

        // Permissions check
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role !== 'ORG_OWNER' && user.membership_role !== 'ORG_ADMIN') {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden. Only Admins can modify reconciliation records.' } }, { status: 403 });
            }
            if (commRecord.organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Cross-organization modification denied.' } }, { status: 403 });
            }
        }

        await client.query('BEGIN');

        const updates = [];
        const values = [];
        let vIdx = 1;

        if (body.reconciliation_status !== undefined) {
            updates.push(`reconciliation_status = $${vIdx++}`);
            values.push(body.reconciliation_status);
            
            // Auto-timestamp if confirmed
            if (['PAYMENT_CONFIRMED', 'COMMISSION_CONFIRMED'].includes(body.reconciliation_status)) {
                updates.push(`payment_confirmed_at = NOW()`);
                updates.push(`payment_confirmed_by = $${vIdx++}`);
                values.push(user.id);
            }
        }
        
        if (body.confirmed_commission_amount !== undefined) {
            updates.push(`confirmed_commission_amount = $${vIdx++}`);
            values.push(body.confirmed_commission_amount);
        }
        
        if (body.has_discrepancy !== undefined) {
            updates.push(`has_discrepancy = $${vIdx++}`);
            values.push(body.has_discrepancy);
        }

        if (body.payment_notes !== undefined) {
            updates.push(`payment_notes = $${vIdx++}`);
            values.push(body.payment_notes);
        }

        updates.push(`updated_at = NOW()`);

        if (updates.length > 1) {
            const { rows: updated } = await client.query(`
                UPDATE policy_commissions SET ${updates.join(', ')}
                WHERE id = $${vIdx} RETURNING *
            `, [...values, commissionId]);

            // Audit Trail
            await client.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload, created_at)
                VALUES ($1, 'MANUAL_RECONCILIATION_UPDATE', 'POLICY_COMMISSION', $2, $3, NOW())
            `, [
                user.id, 
                commissionId, 
                { 
                    updates: body, 
                    organization_id: commRecord.organization_id 
                }
            ]);

            // Synchronous Task Creation
            const { createTask } = await import('@/lib/services/task.service');
            if (body.reconciliation_status === 'RECONCILIATION_NEEDED') {
                await createTask({
                    organization_id: commRecord.organization_id,
                    source: 'WORKFLOW_TRIGGER',
                    task_type: 'RECONCILIATION_REVIEW',
                    priority: 'HIGH',
                    related_entity_type: 'COMMISSION',
                    related_entity_id: commissionId,
                    title: 'Reconciliation Needed',
                    description: body.discrepancy_note || 'Manual review required for commission reconciliation.',
                    assigned_role_hint: 'ADMIN'
                }, user.id);
            }
            if (body.has_discrepancy === true) {
                await createTask({
                    organization_id: commRecord.organization_id,
                    source: 'WORKFLOW_TRIGGER',
                    task_type: 'DISCREPANCY_RESOLUTION',
                    priority: 'HIGH',
                    related_entity_type: 'COMMISSION',
                    related_entity_id: commissionId,
                    title: 'Commission Discrepancy Flagged',
                    description: body.discrepancy_note || 'A discrepancy was flagged during reconciliation.',
                    assigned_role_hint: 'ADMIN'
                }, user.id);
            }
        }

        await client.query('COMMIT');
        return NextResponse.json({ ok: true });
    } catch (e: any) {
        await client.query('ROLLBACK');
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    } finally {
        client.release();
    }
}
