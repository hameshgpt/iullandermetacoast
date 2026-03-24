import { NextResponse } from 'next/server';
import { Pool } from 'pg';

export async function GET() {
    try {
        const pool = new Pool({
            connectionString: process.env.POSTGRES_URL?.trim() || process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL_NO_SSL?.trim(),
            ssl: { rejectUnauthorized: false }
        });
        const { rows } = await pool.query('SELECT 1 as val');
        await pool.end();
        return NextResponse.json({ ok: true, rows, env: process.env.POSTGRES_URL ? 'defined' : 'undefined' });
    } catch (e) {
        return NextResponse.json({ error: String(e.stack || e.message || e), env: process.env.POSTGRES_URL ? 'defined' : 'undefined' });
    }
}
