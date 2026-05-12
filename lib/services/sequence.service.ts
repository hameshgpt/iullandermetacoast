import { pool } from '@/lib/db/pool';
import { createTask } from './task.service';
import { CommunicationService } from './communication.service';

import { PoolClient } from 'pg';

export async function enrollEntity(sequenceId: string, entityType: string, entityId: string, organizationId: string, injectedClient?: PoolClient) {
    const client = injectedClient || await pool.connect();
    try {
        if (!injectedClient) await client.query('BEGIN');

        // Check if sequence is active natively
        const { rows: seqRows } = await client.query(`SELECT id FROM workflow_sequences WHERE id = $1 AND is_active = true`, [sequenceId]);
        if (seqRows.length === 0) throw new Error('Sequence is inactive or not found.');

        // Get the first step to calculate initial delay organically
        const { rows: steps } = await client.query(`
            SELECT delay_minutes 
            FROM workflow_sequence_steps 
            WHERE sequence_id = $1 AND step_order = 1
        `, [sequenceId]);

        if (steps.length === 0) throw new Error('Sequence has no steps defined natively.');

        const delayMinutes = steps[0].delay_minutes;

        // Upsert enrollment to handle re-enrollment logic smoothly
        const { rows } = await client.query(`
            INSERT INTO workflow_sequence_enrollments (
                sequence_id, organization_id, entity_type, entity_id, 
                current_step_order, status, next_run_at
            ) VALUES ($1, $2, $3, $4, 1, 'ACTIVE', NOW() + INTERVAL '${delayMinutes} minutes')
            ON CONFLICT (sequence_id, entity_type, entity_id) 
            DO UPDATE SET 
                status = 'ACTIVE', 
                current_step_order = 1, 
                next_run_at = NOW() + INTERVAL '${delayMinutes} minutes',
                completed_at = NULL
            RETURNING *
        `, [sequenceId, organizationId, entityType, entityId]);

        await client.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES (NULL, 'SEQUENCE_ENROLLED', $1, $2, $3)
        `, [entityType, entityId, JSON.stringify({ sequence_id: sequenceId })]);

        if (!injectedClient) await client.query('COMMIT');
        return rows[0];
    } catch (e) {
        if (!injectedClient) await client.query('ROLLBACK');
        throw e;
    } finally {
        if (!injectedClient) client.release();
    }
}

export async function cancelEnrollment(sequenceId: string, entityType: string, entityId: string) {
    const { rows } = await pool.query(`
        UPDATE workflow_sequence_enrollments 
        SET status = 'CANCELLED', next_run_at = NULL
        WHERE sequence_id = $1 AND entity_type = $2 AND entity_id = $3
        RETURNING *
    `, [sequenceId, entityType, entityId]);
    return rows[0];
}

export async function executePendingSteps(injectedClient?: PoolClient) {
    const client = injectedClient || await pool.connect();
    let examined = 0;
    let advanced = 0;
    let failed = 0;
    try {
        if (!injectedClient) await client.query('BEGIN');

        // Fetch due enrollments explicitly locking the rows natively to prevent concurrent processing
        const { rows: pending } = await client.query(`
            SELECT e.id as enrollment_id, e.sequence_id, e.organization_id, e.entity_type, e.entity_id, e.current_step_order,
                   s.id as step_id, s.action_type, s.action_payload
            FROM workflow_sequence_enrollments e
            JOIN workflow_sequence_steps s ON e.sequence_id = s.sequence_id AND e.current_step_order = s.step_order
            WHERE e.status = 'ACTIVE' 
              AND e.next_run_at <= NOW()
            FOR UPDATE OF e SKIP LOCKED
        `);

        let itemIndex = 0;
        for (const run of pending) {
            itemIndex++;
            examined++;
            try {
                await client.query(`SAVEPOINT seq_item_${itemIndex}`);
                // Execute Action Natively
                await executeSequenceAction(run, client);

                // Determine if there is a next step
                const { rows: nextSteps } = await client.query(`
                    SELECT step_order, delay_minutes 
                    FROM workflow_sequence_steps 
                    WHERE sequence_id = $1 AND step_order > $2
                    ORDER BY step_order ASC LIMIT 1
                `, [run.sequence_id, run.current_step_order]);

                if (nextSteps.length > 0) {
                    const nextStep = nextSteps[0];
                    await client.query(`
                        UPDATE workflow_sequence_enrollments
                        SET current_step_order = $1, next_run_at = NOW() + INTERVAL '${nextStep.delay_minutes} minutes'
                        WHERE id = $2
                    `, [nextStep.step_order, run.enrollment_id]);
                } else {
                    await client.query(`
                        UPDATE workflow_sequence_enrollments
                        SET status = 'COMPLETED', next_run_at = NULL, completed_at = NOW()
                        WHERE id = $1
                    `, [run.enrollment_id]);
                }

                advanced++;
            } catch (err) {
                console.error(`Sequence Execution Failed natively for enrollment ${run.enrollment_id}:`, err);
                await client.query(`ROLLBACK TO SAVEPOINT seq_item_${itemIndex}`);
                // Pause it on failure to prevent infinite retry loops organically
                await client.query(`
                    UPDATE workflow_sequence_enrollments
                    SET status = 'PAUSED', next_run_at = NULL
                    WHERE id = $1
                `, [run.enrollment_id]);
                failed++;
            }
        }

        if (!injectedClient) await client.query('COMMIT');
        return { examined, advanced, failed };
    } catch (e) {
        if (!injectedClient) await client.query('ROLLBACK');
        throw e;
    } finally {
        if (!injectedClient) client.release();
    }
}

export async function executeSequenceAction(run: any, client: any) {
    switch (run.action_type) {
        case 'CREATE_TASK':
            await createTask({
                organization_id: run.organization_id,
                source: 'WORKFLOW_TRIGGER',
                task_type: run.action_payload.task_type || 'FOLLOW_UP',
                priority: run.action_payload.priority || 'MEDIUM',
                related_entity_type: run.entity_type,
                related_entity_id: run.entity_id,
                title: run.action_payload.title || 'Sequence Task',
                description: run.action_payload.description || 'Auto-generated natively by sequence runner',
            }, null, client);
            break;
        case 'LOG_COMMUNICATION_DRAFT':
            // Fetch a valid system actor (e.g. Org Owner) organically
            const { rows: owners } = await client.query(`SELECT id FROM users WHERE organization_id = $1 AND membership_role IN ('ORG_OWNER', 'ORG_ADMIN') LIMIT 1`, [run.organization_id]);
            const sysActor = owners.length > 0 ? owners[0].id : null;
            if (!sysActor) throw new Error('No valid system actor found in organization');

            const { JobQueueService } = await import('./job-queue.service');
            const draftIdempotencyKey = `SEQ_DRAFT_${run.sequence_id}_${run.step_order}_${run.entity_type}_${run.entity_id}`;

            await JobQueueService.enqueueUniqueJob('GENERATE_COMMUNICATION_DRAFT', {
                organizationId: run.organization_id,
                actorId: sysActor,
                entityType: run.entity_type,
                entityId: run.entity_id,
                actionPayload: run.action_payload
            }, draftIdempotencyKey, { priority: 50 }, client);
            break;
        case 'SEND_NOTIFICATION':
            const notifySvc = await import('./notifications.service');
            await notifySvc.dispatchNotification(client, {
                user_id: run.action_payload.target_user_id, // Target explicitly bound in sequence schema payload
                title: run.action_payload.title || 'Sequence Notification',
                message: run.action_payload.message || 'Triggered by sequence step.',
                category: 'OPERATIONAL',
                signal: 'WORKFLOW_SEQUENCE',
                idempotency_key: `SEQ_NOTIFY_${run.enrollment_id}_${run.step_id}`
            });
            break;
        case 'ESCALATE_TASK':
            if (run.entity_type !== 'TASK') throw new Error('ESCALATE_TASK requires TASK entity natively.');
            const taskSvc = await import('./task.service');
            const { rows: actors } = await client.query(`SELECT id FROM users WHERE organization_id = $1 AND membership_role IN ('ORG_OWNER', 'ORG_ADMIN') LIMIT 1`, [run.organization_id]);
            const escalateActor = actors.length > 0 ? actors[0].id : null;
            if (!escalateActor) throw new Error('No valid system actor found natively to process escalation.');
            await taskSvc.updateTaskStatus(run.entity_id, 'ESCALATED', escalateActor, 'Automated sequence escalation', client);
            break;
        case 'ENROLL_SEQUENCE':
            await enrollEntity(
                run.action_payload.sequence_id,
                run.entity_type,
                run.entity_id,
                run.organization_id,
                client
            );
            break;
        default:
            console.log(`Action type ${run.action_type} currently unhandled natively.`);
            break;
    }
}
