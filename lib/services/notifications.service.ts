import { PoolClient } from 'pg';
import { pool } from '@/lib/db/pool';
import { sendExternalOperationalAlert } from '@/lib/services/email.service';

export type NotificationCategory = 'OPERATIONAL' | 'MANAGEMENT' | 'MOTIVATIONAL';

export interface NotificationPayload {
    user_id: string;
    category: NotificationCategory;
    title: string;
    message: string;
    signal: string;
    link_target?: string;
    idempotency_key?: string;
}

/**
 * Pure Distribution Pipe: Natively attempts immutable notification insert.
 * Rejects silent duplicates cleanly if idempotency key restricts repetitive triggers natively.
 */
export async function dispatchNotification(
    client: PoolClient | null, 
    payload: NotificationPayload
) {
    const { user_id, category, title, message, signal, link_target, idempotency_key } = payload;
    
    // Safety check forcing standard signal mapping cleanly
    const safeTarget = link_target || null;
    const safeKey = idempotency_key || null;

    let insertedId: string | null = null;

    if (client) {
        const { rows } = await client.query(`
            INSERT INTO system_notifications 
            (user_id, category, signal, title, message, link_target, idempotency_key, type, is_read)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $2, false)
            ON CONFLICT (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
            RETURNING id
        `, [user_id, category, signal, title, message, safeTarget, safeKey]);
        insertedId = rows[0]?.id || null;
    } else {
        const { rows } = await pool.query(`
            INSERT INTO system_notifications 
            (user_id, category, signal, title, message, link_target, idempotency_key, type, is_read)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $2, false)
            ON CONFLICT (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING
            RETURNING id
        `, [user_id, category, signal, title, message, safeTarget, safeKey]);
        insertedId = rows[0]?.id || null;
    }

    // ═══════════════════════════════════════════════════════
    // PHASE 21: OUTBOX MODEL FOR DELIVERY
    // ═══════════════════════════════════════════════════════
    if (insertedId && (category === 'OPERATIONAL' || category === 'MANAGEMENT')) {
        const { JobQueueService } = await import('./job-queue.service');
        await JobQueueService.enqueueUniqueJob(
            'SEND_NOTIFICATION',
            { notificationId: insertedId, userId: user_id, title, message },
            `SEND_NOTIF_${insertedId}`,
            { priority: 10, max_attempts: 3 },
            client || undefined
        );
    }
}

/**
 * Executes isolation natively determining whether target user qualifies explicitly.
 * This is now the handler logic for SEND_NOTIFICATION jobs.
 */
export async function processExternalDeliverySafe(client: PoolClient | null, notificationId: string, userId: string, title: string, message: string) {
    // 1. Fetch User Identity isolating RBAC limits correctly natively
    let userRow = null;
    if (client) {
        const { rows } = await client.query(`SELECT email, role FROM users WHERE id = $1 AND status = 'ACTIVE'`, [userId]);
        userRow = rows[0];
    } else {
        const { rows } = await pool.query(`SELECT email, role FROM users WHERE id = $1 AND status = 'ACTIVE'`, [userId]);
        userRow = rows[0];
    }

    if (!userRow) return;

    // 2. Strict Role Protection Limit
    // "Muted for AGENT in V1"
    if (!['ADMIN', 'OPS', 'MANAGER'].includes(userRow.role)) return;

    // 3. Execute Transmission Wrapper isolating SMTP boundaries safely
    const sentOk = await sendExternalOperationalAlert({
        to: userRow.email,
        subject: `[Meta Coast CRM] ${title}`,
        text: message,
        html: `<div style="font-family:sans-serif;color:#333;"><p><strong>${title}</strong></p><p>${message}</p><hr/><p style="font-size:10px;color:#777;">This is a system-generated alert originating from the Meta Coast intelligence layer.</p></div>`
    });

    // 4. Record Native Audit tracking pipeline paths effectively
    const status = sentOk ? 'SENT' : 'FAILED';
    const timestamp = sentOk ? 'NOW()' : 'NULL';
    
    if (client) {
        await client.query(`
            INSERT INTO notification_deliveries (notification_id, channel, recipient, status, delivered_at)
            VALUES ($1, 'EMAIL', $2, $3, ${timestamp})
        `, [notificationId, userRow.email, status]);
    } else {
        await pool.query(`
            INSERT INTO notification_deliveries (notification_id, channel, recipient, status, delivered_at)
            VALUES ($1, 'EMAIL', $2, $3, $4)
        `, [notificationId, userRow.email, status, timestamp === 'NULL' ? null : new Date().toISOString()]);
    }
}

/**
 * Executes secure multi-cast telemetry routing directly mapped to RBAC bounds flawlessly.
 */
export async function dispatchRoleNotification(
    client: PoolClient,
    targetRoles: string[],
    payload: Omit<NotificationPayload, 'user_id'>
) {
    if (targetRoles.length === 0) return;
    
    // Extrapolate recipients securely targeting native verified identities
    const { rows: recipients } = await client.query(
        `SELECT id FROM users WHERE role = ANY($1) AND status = 'ACTIVE'`,
        [targetRoles]
    );

    for (const recipient of recipients) {
        await dispatchNotification(client, { ...payload, user_id: recipient.id });
    }
}
