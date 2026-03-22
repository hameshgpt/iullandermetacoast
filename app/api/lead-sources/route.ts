import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.POSTGRES_URL,
  ssl: { rejectUnauthorized: false }
});

export async function GET(req: Request) {
    try {
        await requireUser();
        const client = await pool.connect();
        try {
            const url = new URL(req.url);
            const all = url.searchParams.get('all') === 'true';
            
            const query = all 
                ? 'SELECT * FROM lead_sources ORDER BY sort_order ASC, name ASC'
                : 'SELECT id, name FROM lead_sources WHERE is_active = true ORDER BY sort_order ASC, name ASC';
                
            const { rows } = await client.query(query);
            return NextResponse.json({ ok: true, data: rows });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Failed to fetch lead sources" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'MANAGER') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
        const { name, sort_order } = await req.json();
        if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

        const client = await pool.connect();
        try {
            const { rows } = await client.query(
                'INSERT INTO lead_sources (name, sort_order) VALUES ($1, $2) RETURNING *',
                [name.trim(), sort_order || 0]
            );
            return NextResponse.json(rows[0]);
        } catch(e: any) {
            if (e.code === '23505') return NextResponse.json({ error: 'Lead source with this name already exists' }, { status: 409 });
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Failed to create lead source" }, { status: 500 });
    }
}

export async function PATCH(req: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'MANAGER') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
        const { id, name, sort_order, is_active } = await req.json();
        if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });

        const client = await pool.connect();
        try {
            const updates = [];
            const values = [id];
            let idx = 2;

            if (name !== undefined) { updates.push(`name = $${idx++}`); values.push(name.trim()); }
            if (sort_order !== undefined) { updates.push(`sort_order = $${idx++}`); values.push(sort_order); }
            if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); values.push(is_active); }

            if (updates.length === 0) return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
            
            updates.push(`updated_at = NOW()`);

            const { rows } = await client.query(
                `UPDATE lead_sources SET ${updates.join(', ')} WHERE id = $1 RETURNING *`,
                values
            );
            
            if (rows.length === 0) return NextResponse.json({ error: 'Lead source not found' }, { status: 404 });
            return NextResponse.json(rows[0]);
            
        } catch (e: any) {
            if (e.code === '23505') return NextResponse.json({ error: 'Lead source with this name already exists' }, { status: 409 });
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Failed to update lead source" }, { status: 500 });
    }
}
