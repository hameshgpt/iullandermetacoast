import { pool } from './pool';
import { PoolClient } from 'pg';

export interface AppUser {
  id: string;
  role: 'AGENT' | 'MANAGER' | 'ADMIN' | 'OPS';
}

export async function withDbSessionContext<T>(
  user: AppUser,
  work: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // Set Local Transaction Vars mapped natively into Postgres schema app.user_id() helper
    await client.query('SET LOCAL app.user_id = $1', [user.id]);
    await client.query('SET LOCAL app.role = $1', [user.role]);

    const result = await work(client);

    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
