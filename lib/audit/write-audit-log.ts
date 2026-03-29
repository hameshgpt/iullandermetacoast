import { PoolClient } from 'pg';
import { pool } from '@/lib/db/pool';

export type AuditLogSource = 'UI_AGENT' | 'UI_ADMIN' | 'SYSTEM_AUTOMATION' | 'IMPORT_JOB' | 'EXTERNAL_API';
export type AuditLogEntityType = 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY' | 'USER' | 'COMMISSION' | 'TASK' | 'RECRUITING_CANDIDATE' | 'DOCUMENT' | string;

export async function writeAuditLog(
  client: PoolClient | null,
  userId: string,
  actionType: string,
  entityType: AuditLogEntityType,
  entityId: string,
  oldValues: unknown | null,
  newValues: unknown | null,
  source: AuditLogSource
) {
  if (client) {
      await client.query(
        `INSERT INTO audit_logs 
         (user_id, action_type, entity_type, entity_id, old_values, new_values, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [userId, actionType, entityType, entityId, JSON.stringify(oldValues), JSON.stringify(newValues), source]
      );
  } else {
      await pool.query(
        `INSERT INTO audit_logs (user_id, action_type, entity_type, entity_id, old_values, new_values, source) 
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
         [userId, actionType, entityType, entityId, JSON.stringify(oldValues), JSON.stringify(newValues), source]
      );
  }
}
