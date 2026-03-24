import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim(),
  ssl: { rejectUnauthorized: false }
});
