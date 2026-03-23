import { Pool } from 'pg';

export const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require'
});
