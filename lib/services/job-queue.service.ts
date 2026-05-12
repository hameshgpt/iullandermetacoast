import { PoolClient } from 'pg';
import { pool } from '@/lib/db/pool';

export type JobType = 
    | 'SEND_NOTIFICATION'
    | 'SEND_EMAIL'
    | 'RUN_DIGEST'
    | 'GENERATE_COMMUNICATION_DRAFT';

export interface EnqueueJobOptions {
    organization_id?: string;
    priority?: number;
    idempotency_key?: string;
    max_attempts?: number;
    created_by_user_id?: string;
    run_after?: Date;
}

const BACKOFF_MINUTES = [5, 15, 60, 240, 1440]; // 5m, 15m, 1h, 4h, 24h

export class JobQueueService {
    
    /**
     * Natively enqueues a new background job.
     */
    static async enqueueJob(
        jobType: JobType,
        payload: any,
        options: EnqueueJobOptions = {},
        injectedClient?: PoolClient
    ) {
        const client = injectedClient || await pool.connect();
        try {
            if (!injectedClient) await client.query('BEGIN');
            else await client.query('SAVEPOINT before_enqueue_job');

            const priority = options.priority ?? 100;
            const maxAttempts = options.max_attempts ?? 5;
            const nextAttemptAt = options.run_after ? options.run_after.toISOString() : 'NOW()';

            const { rows } = await client.query(`
                INSERT INTO job_queue (
                    job_type, organization_id, payload, priority, max_attempts, 
                    idempotency_key, created_by_user_id, next_attempt_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, ${options.run_after ? '$8' : 'NOW()'})
                RETURNING *
            `, options.run_after 
                ? [jobType, options.organization_id || null, JSON.stringify(payload), priority, maxAttempts, options.idempotency_key || null, options.created_by_user_id || null, nextAttemptAt]
                : [jobType, options.organization_id || null, JSON.stringify(payload), priority, maxAttempts, options.idempotency_key || null, options.created_by_user_id || null]
            );

            if (!injectedClient) await client.query('COMMIT');
            else await client.query('RELEASE SAVEPOINT before_enqueue_job');
            return rows[0];
        } catch (e: any) {
            if (!injectedClient) await client.query('ROLLBACK');
            else await client.query('ROLLBACK TO SAVEPOINT before_enqueue_job');
            
            if (e.code === '23505' && options.idempotency_key) {
                // Return existing safely on idempotent duplicate
                const { rows } = await client.query(`SELECT * FROM job_queue WHERE idempotency_key = $1`, [options.idempotency_key]);
                return rows[0];
            }
            throw e;
        } finally {
            if (!injectedClient) client.release();
        }
    }

    /**
     * Syntactic sugar for safe idempotent enqueueing.
     */
    static async enqueueUniqueJob(
        jobType: JobType,
        payload: any,
        idempotencyKey: string,
        options: Omit<EnqueueJobOptions, 'idempotency_key'> = {},
        injectedClient?: PoolClient
    ) {
        return this.enqueueJob(jobType, payload, { ...options, idempotency_key: idempotencyKey }, injectedClient);
    }

    /**
     * Atomically claims a bounded batch of jobs utilizing FOR UPDATE SKIP LOCKED.
     * Recovers stale RUNNING jobs natively if locked_at is > 10 minutes ago.
     */
    static async claimJobs(limit: number = 25) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            // 1. Recover stale jobs (worker crashed without resolving attempt)
            await client.query(`
                UPDATE job_queue 
                SET status = 'PENDING', locked_at = NULL, locked_by = NULL
                WHERE status = 'RUNNING' 
                  AND locked_at < NOW() - INTERVAL '10 minutes'
            `);

            const workerId = `worker-${Math.random().toString(36).substring(2, 9)}`;

            // 2. Claim available
            const { rows: claimed } = await client.query(`
                UPDATE job_queue
                SET status = 'RUNNING', locked_at = NOW(), locked_by = $1
                WHERE id IN (
                    SELECT id FROM job_queue
                    WHERE status = 'PENDING'
                      AND next_attempt_at <= NOW()
                    ORDER BY priority DESC, next_attempt_at ASC
                    FOR UPDATE SKIP LOCKED
                    LIMIT $2
                )
                RETURNING *
            `, [workerId, limit]);

            // 3. Register running attempts explicitly
            for (const job of claimed) {
                const { rows: attempt } = await client.query(`
                    INSERT INTO job_attempts (job_id, attempt_number, status, worker_id)
                    VALUES ($1, $2, 'RUNNING', $3)
                    RETURNING id
                `, [job.id, job.attempts + 1, workerId]);
                job._attempt_id = attempt[0].id; // Inject for handler usage
            }

            await client.query('COMMIT');
            return claimed;
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    /**
     * Marks a running job as SUCCEEDED organically.
     */
    static async markJobSucceeded(jobId: string, attemptId: string, resultPayload: any = null) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            await client.query(`
                UPDATE job_queue
                SET status = 'SUCCEEDED', finished_at = NOW(), result_payload = $1, attempts = attempts + 1, locked_at = NULL, locked_by = NULL
                WHERE id = $2
            `, [resultPayload ? JSON.stringify(resultPayload) : null, jobId]);

            await client.query(`
                UPDATE job_attempts
                SET status = 'SUCCEEDED', finished_at = NOW(), result_payload = $1
                WHERE id = $2
            `, [resultPayload ? JSON.stringify(resultPayload) : null, attemptId]);

            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    /**
     * Marks a running job as FAILED and applies deterministic backoff or DEAD_LETTER scaling natively.
     */
    static async markJobFailed(jobId: string, attemptId: string, errorMsg: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const { rows: jobs } = await client.query(`SELECT attempts, max_attempts FROM job_queue WHERE id = $1 FOR UPDATE`, [jobId]);
            if (jobs.length === 0) throw new Error('Job not found');
            const job = jobs[0];

            const currentAttempt = job.attempts + 1; // It was incremented virtually during claim mapping
            const isExhausted = currentAttempt >= job.max_attempts;

            if (isExhausted) {
                await client.query(`
                    UPDATE job_queue
                    SET status = 'DEAD_LETTER', finished_at = NOW(), last_error = $1, attempts = $2, locked_at = NULL, locked_by = NULL
                    WHERE id = $3
                `, [errorMsg, currentAttempt, jobId]);
            } else {
                const backoffIdx = Math.min(currentAttempt - 1, BACKOFF_MINUTES.length - 1);
                const delayMins = BACKOFF_MINUTES[backoffIdx];
                await client.query(`
                    UPDATE job_queue
                    SET status = 'PENDING', locked_at = NULL, locked_by = NULL,
                        next_attempt_at = NOW() + INTERVAL '${delayMins} minutes',
                        last_error = $1, attempts = $2
                    WHERE id = $3
                `, [errorMsg, currentAttempt, jobId]);
            }

            await client.query(`
                UPDATE job_attempts
                SET status = 'FAILED', finished_at = NOW(), error_message = $1
                WHERE id = $2
            `, [errorMsg, attemptId]);

            await client.query('COMMIT');
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    /**
     * Manually retries a DEAD_LETTER or FAILED job natively.
     */
    static async retryJob(jobId: string, actorId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const { rows: existing } = await client.query(`SELECT status, payload FROM job_queue WHERE id = $1 FOR UPDATE`, [jobId]);
            if (existing.length === 0 || !['FAILED', 'DEAD_LETTER'].includes(existing[0].status)) {
                throw new Error('Job is not in a retryable state natively');
            }
            const job = existing[0];
            const priorStatus = job.status;

            const { rows } = await client.query(`
                UPDATE job_queue
                SET status = 'PENDING', attempts = 0, locked_at = NULL, locked_by = NULL,
                    finished_at = NULL, next_attempt_at = NOW(), last_error = NULL
                WHERE id = $1 AND status IN ('FAILED', 'DEAD_LETTER')
                RETURNING *
            `, [jobId]);

            if (rows.length > 0) {
                const payload = typeof job.payload === 'string' ? JSON.parse(job.payload) : job.payload;
                let linkedRecovery = null;
                
                if (payload.metadata?.digestDeliveryLogId) {
                    await client.query(`UPDATE digest_delivery_log SET status = 'QUEUED' WHERE id = $1`, [payload.metadata.digestDeliveryLogId]);
                    linkedRecovery = { type: 'digest_delivery_log', id: payload.metadata.digestDeliveryLogId, prior_state: 'FAILED', new_state: 'QUEUED' };
                }

                await client.query(`
                    INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                    VALUES ($1, 'JOB_RETRIED_MANUALLY', 'JOB_QUEUE', $2, $3)
                `, [actorId, jobId, JSON.stringify({ prior_status: priorStatus, new_status: 'PENDING', linked_recovery: linkedRecovery })]);
            }

            await client.query('COMMIT');
            return rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }

    static async cancelJob(jobId: string, actorId: string) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            const { rows: existing } = await client.query(`SELECT status, payload FROM job_queue WHERE id = $1 FOR UPDATE`, [jobId]);
            if (existing.length === 0 || !['PENDING', 'FAILED', 'DEAD_LETTER'].includes(existing[0].status)) {
                throw new Error('Job is not in a cancellable state natively');
            }
            const job = existing[0];
            const priorStatus = job.status;

            const { rows } = await client.query(`
                UPDATE job_queue
                SET status = 'CANCELLED', finished_at = NOW(), locked_at = NULL, locked_by = NULL
                WHERE id = $1 AND status IN ('PENDING', 'DEAD_LETTER', 'FAILED')
                RETURNING *
            `, [jobId]);

            if (rows.length > 0) {
                const payload = typeof job.payload === 'string' ? JSON.parse(job.payload) : job.payload;
                let linkedRecovery = null;
                
                if (payload.metadata?.digestDeliveryLogId) {
                    await client.query(`UPDATE digest_delivery_log SET status = 'CANCELLED' WHERE id = $1`, [payload.metadata.digestDeliveryLogId]);
                    linkedRecovery = { type: 'digest_delivery_log', id: payload.metadata.digestDeliveryLogId, prior_state: 'QUEUED/FAILED', new_state: 'CANCELLED' };
                }

                await client.query(`
                    INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                    VALUES ($1, 'JOB_CANCELLED_MANUALLY', 'JOB_QUEUE', $2, $3)
                `, [actorId, jobId, JSON.stringify({ action: 'CANCELLED', prior_status: priorStatus, linked_recovery: linkedRecovery })]);
            }

            await client.query('COMMIT');
            return rows[0];
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            client.release();
        }
    }
}
