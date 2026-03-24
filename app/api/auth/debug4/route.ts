import { NextResponse } from 'next/server';
import { Pool } from 'pg';

export async function GET() {
    try {
        const pool = new Pool({
            connectionString: (process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL_NO_SSL)?.trim().replace(/^"|"$/g, ''),
            ssl: { rejectUnauthorized: false }
        });
        const { rows } = await pool.query('SELECT 1 as val');
        return NextResponse.json({ ok: true, rows });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message || String(e) });
    }
}
