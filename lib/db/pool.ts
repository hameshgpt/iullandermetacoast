import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: (process.env.DATABASE_URL || process.env.POSTGRES_URL)?.trim().replace(/^"|"$/g, ''),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});
