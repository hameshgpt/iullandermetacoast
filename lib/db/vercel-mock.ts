import { Pool } from 'pg';

const pool = new Pool({
    connectionString: process.env.POSTGRES_URL?.trim() || process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL_NO_SSL?.trim(),
    ssl: { rejectUnauthorized: false }
});

export const db = pool;
export const sql = async (strings: TemplateStringsArray, ...values: any[]) => {
    const text = strings.reduce((prev, curr, i) => prev + curr + (i < values.length ? `$${i + 1}` : ''), '');
    return pool.query(text, values);
};
