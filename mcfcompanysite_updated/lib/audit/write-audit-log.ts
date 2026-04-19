import { PoolClient } from 'pg';
import { pool } from '@/lib/db/pool';

export type AuditLogSource = 'UI_AGENT' | 'UI_ADMIN' | 'SYSTEM_AUTOMATION' | 'IMPORT_JOB' | 'EXTERNAL_API';
export type AuditLogEntityType = 'LEAD' | 'CLIENT' | 'APPLICATION' | 'POLICY' | 'USER' | 'COMMISSION' | 'TASK' | 'RECRUITING_CANDIDATE' | 'DOCUMENT' | string;

const SENSITIVE_KEYS = new Set([
  'password', 'password_hash', 'session', 'session_version', 'token', 
  'access_token', 'refresh_token', 'authorization', 'cookie', 
  'ssn', 'tax_id', 'encrypted_dob', 'storage_key', 
  'presignedurl', 'presigned_url', 'headers', 'body'
]);

function sanitizePayload(obj: any): any {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj !== 'object') return obj;
    
    if (Array.isArray(obj)) {
        return obj.map(item => sanitizePayload(item));
    }

    const sanitized: any = {};
    for (const [key, value] of Object.entries(obj)) {
        const lowerKey = key.toLowerCase();
        if (SENSITIVE_KEYS.has(lowerKey)) {
            sanitized[key] = '[REDACTED]';
        } else {
            sanitized[key] = sanitizePayload(value);
        }
    }
    return sanitized;
}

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
  const safeOldValues = sanitizePayload(oldValues);
  const safeNewValues = sanitizePayload(newValues);

  if (client) {
      await client.query(
        `INSERT INTO audit_logs 
         (user_id, action_type, entity_type, entity_id, old_values, new_values, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [userId, actionType, entityType, entityId, JSON.stringify(safeOldValues), JSON.stringify(safeNewValues), source]
      );
  } else {
      await pool.query(
        `INSERT INTO audit_logs (user_id, action_type, entity_type, entity_id, old_values, new_values, source) 
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
         [userId, actionType, entityType, entityId, JSON.stringify(safeOldValues), JSON.stringify(safeNewValues), source]
      );
  }
}
