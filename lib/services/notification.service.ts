import { pool } from '@/lib/db/pool';

export interface CreateNotificationDTO {
    user_id: string;
    type: string; // E.g., 'SYSTEM', 'DIGEST', 'ONBOARDING', 'REVIEW'
    category?: string; // 'OPERATIONAL', 'MOTIVATIONAL', 'SYSTEM'
    signal?: string; // e.g., 'NEEDS_REVIEW', 'ACHIEVEMENT_UNLOCKED'
    title: string;
    message: string;
    link_target?: string;
}

/**
 * Emit an in-app notification.
 */
export async function emitNotification(dto: CreateNotificationDTO, clientTx?: any) {
    const query = `
        INSERT INTO system_notifications (user_id, type, category, signal, title, message, link_target, is_read, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, false, NOW())
        RETURNING *
    `;
    const vals = [
        dto.user_id, 
        dto.type, 
        dto.category || 'SYSTEM', 
        dto.signal || null, 
        dto.title, 
        dto.message, 
        dto.link_target || null
    ];

    if (clientTx) {
        const { rows } = await clientTx.query(query, vals);
        return rows[0];
    } else {
        const client = await pool.connect();
        try {
            const { rows } = await client.query(query, vals);
            return rows[0];
        } finally {
            client.release();
        }
    }
}
