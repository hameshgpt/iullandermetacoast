import { PoolClient } from 'pg';

export async function writeActivity(
  client: PoolClient,
  userId: string,
  entityType: 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY' | 'USER' | 'COMMISSION',
  entityId: string,
  activityType: string,
  description: string,
  metadata: unknown = null
) {
  // Enforce business activity log isolation
  await client.query(
    `INSERT INTO activities 
     (user_id, entity_type, entity_id, activity_type, description, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [userId, entityType, entityId, activityType, description, JSON.stringify(metadata)]
  );
}
