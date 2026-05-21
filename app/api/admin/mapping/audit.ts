import { pool } from '@/lib/db/pool';

export async function logSystemEvent(
    client: any, 
    eventType: string, 
    entityType: string, 
    entityId: string | null, 
    actorUserId: string, 
    payload: any
) {
    const db = client || pool;
    await db.query(`
        INSERT INTO system_events (id, event_type, entity_type, entity_id, actor_user_id, payload, created_at)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, NOW())
    `, [eventType, entityType, entityId, actorUserId, JSON.stringify(payload)]);
}
