import { Pool } from 'pg';

const pool = new Pool({
    connectionString: process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL_NO_SSL,
    ssl: (process.env.POSTGRES_URL || process.env.DATABASE_URL || '')?.includes('localhost') || (process.env.POSTGRES_URL || process.env.DATABASE_URL || '')?.includes('127.0.0.1') ? false : { rejectUnauthorized: false }
});

export const db = pool;
export const sql = async (strings: TemplateStringsArray, ...values: any[]) => {
    const text = strings.reduce((prev, curr, i) => prev + curr + (i < values.length ? `$${i + 1}` : ''), '');
    return pool.query(text, values);
};
