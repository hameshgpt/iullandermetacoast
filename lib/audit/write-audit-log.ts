import { PoolClient } from 'pg';

export type AuditLogSource = 'UI_AGENT' | 'UI_ADMIN' | 'SYSTEM_AUTOMATION' | 'IMPORT_JOB' | 'EXTERNAL_API';
export type AuditLogEntityType = 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY' | 'USER' | 'COMMISSION' | 'TASK' | 'RECRUITING_CANDIDATE';

export async function writeAuditLog(
  client: PoolClient,
  userId: string,
  actionType: string,
  entityType: AuditLogEntityType,
  entityId: string,
  oldValues: unknown | null,
  newValues: unknown | null,
  source: AuditLogSource
) {
  await client.query(
    `INSERT INTO audit_logs 
     (user_id, action_type, entity_type, entity_id, old_values, new_values, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, actionType, entityType, entityId, JSON.stringify(oldValues), JSON.stringify(newValues), source]
  );
}
