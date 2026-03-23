import { Pool } from 'pg';

const pool = new Pool({
    connectionString: 'postgresql://neondb_owner:REDACTED_NEON_TOKEN@REDACTED_NEON_POOLER_HOST/neondb?sslmode=require',
    ssl: { rejectUnauthorized: false }
});

export const db = pool;
export const sql = async (strings: TemplateStringsArray, ...values: any[]) => {
    const text = strings.reduce((prev, curr, i) => prev + curr + (i < values.length ? `$${i + 1}` : ''), '');
    return pool.query(text, values);
};
