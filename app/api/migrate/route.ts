import { pool } from '@/lib/db/pool';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        await pool.query(`ALTER TABLE applications ADD COLUMN IF NOT EXISTS lead_source TEXT`);
        return NextResponse.json({ ok: true, message: 'lead_source column added to applications table' });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    }
}
