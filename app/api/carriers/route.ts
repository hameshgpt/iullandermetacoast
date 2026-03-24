import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {
        await requireUser();
        const client = await pool.connect();
        try {
            const url = new URL(req.url);
            const all = url.searchParams.get('all') === 'true';
            
            const query = all 
                ? 'SELECT * FROM carriers ORDER BY name ASC'
                : 'SELECT id, name, commission_rate, agency_commission_rate, advanceable_months, default_agent_commission_rate, product_type, effective_date FROM carriers WHERE is_active = true ORDER BY name ASC';
                
            const { rows } = await client.query(query);
            return NextResponse.json(rows);
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Failed to fetch carriers" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'MANAGER') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
        const { name, commission_rate, agency_commission_rate, advanceable_months, default_agent_commission_rate, product_type, effective_date } = await req.json();
        if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

        const client = await pool.connect();
        try {
            const { rows } = await client.query(
                `INSERT INTO carriers 
                 (name, commission_rate, agency_commission_rate, advanceable_months, default_agent_commission_rate, product_type, effective_date) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
                [
                    name.trim(), 
                    commission_rate || 0,
                    agency_commission_rate || 0,
                    advanceable_months || 0,
                    default_agent_commission_rate || 0,
                    product_type || null,
                    effective_date || null
                ]
            );
            return NextResponse.json(rows[0]);
        } catch(e: any) {
            if (e.code === '23505') return NextResponse.json({ error: 'Carrier with this name already exists' }, { status: 409 });
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Failed to create carrier" }, { status: 500 });
    }
}

export async function PATCH(req: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'MANAGER') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
        const { id, name, commission_rate, is_active, agency_commission_rate, advanceable_months, default_agent_commission_rate, product_type, effective_date } = await req.json();
        if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });

        const client = await pool.connect();
        try {
            const updates = [];
            const values = [id];
            let idx = 2;

            if (name !== undefined) { updates.push(`name = $${idx++}`); values.push(name.trim()); }
            if (commission_rate !== undefined) { updates.push(`commission_rate = $${idx++}`); values.push(commission_rate); }
            if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); values.push(is_active); }
            if (agency_commission_rate !== undefined) { updates.push(`agency_commission_rate = $${idx++}`); values.push(agency_commission_rate); }
            if (advanceable_months !== undefined) { updates.push(`advanceable_months = $${idx++}`); values.push(advanceable_months); }
            if (default_agent_commission_rate !== undefined) { updates.push(`default_agent_commission_rate = $${idx++}`); values.push(default_agent_commission_rate); }
            if (product_type !== undefined) { updates.push(`product_type = $${idx++}`); values.push(product_type); }
            if (effective_date !== undefined) { updates.push(`effective_date = $${idx++}`); values.push(effective_date); }

            if (updates.length === 0) return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
            
            updates.push(`updated_at = NOW()`);

            const { rows } = await client.query(
                `UPDATE carriers SET ${updates.join(', ')} WHERE id = $1 RETURNING *`,
                values
            );
            
            if (rows.length === 0) return NextResponse.json({ error: 'Carrier not found' }, { status: 404 });
            return NextResponse.json(rows[0]);
            
        } catch (e: any) {
            if (e.code === '23505') return NextResponse.json({ error: 'Carrier with this name already exists' }, { status: 409 });
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ error: e.message || "Failed to update carrier" }, { status: 500 });
    }
}
