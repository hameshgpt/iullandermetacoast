import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
    try {
        const user = await requireUser();
        const client = await pool.connect();
        try {
            const url = new URL(req.url);
            const all = url.searchParams.get('all') === 'true';

            const isAuthorizedForAdminData = ['ADMIN', 'MANAGER', 'OPS'].includes(user.role);
            if (all && !isAuthorizedForAdminData) {
                return NextResponse.json({ error: 'Unauthorized configuration mapping.' }, { status: 403 });
            }

            const query = all
                ? `SELECT c.*, 
                    (SELECT COUNT(*)::int FROM carrier_product_mappings cpm WHERE cpm.carrier_id = c.id) as mapping_count,
                    (SELECT COUNT(*)::int FROM compensation_schedules cs INNER JOIN carrier_product_mappings cpm ON cs.carrier_product_mapping_id = cpm.id WHERE cpm.carrier_id = c.id) as schedule_count
                   FROM carriers c ORDER BY c.name ASC`
                : (isAuthorizedForAdminData
                    ? `SELECT id, name, agency_commission_rate, advanceable_months, default_agent_commission_rate, created_at, updated_at,
                        (SELECT COUNT(*)::int FROM carrier_product_mappings cpm WHERE cpm.carrier_id = carriers.id) as mapping_count,
                        (SELECT COUNT(*)::int FROM compensation_schedules cs INNER JOIN carrier_product_mappings cpm ON cs.carrier_product_mapping_id = cpm.id WHERE cpm.carrier_id = carriers.id AND cs.effective_end_date IS NULL) as schedule_count
                       FROM carriers WHERE is_active = true ORDER BY sort_order ASC, name ASC`
                    : `SELECT id, name, created_at, updated_at,
                        (SELECT COUNT(*)::int FROM carrier_product_mappings cpm WHERE cpm.carrier_id = carriers.id) as mapping_count,
                        (SELECT COUNT(*)::int FROM compensation_schedules cs INNER JOIN carrier_product_mappings cpm ON cs.carrier_product_mapping_id = cpm.id WHERE cpm.carrier_id = carriers.id AND cs.effective_end_date IS NULL) as schedule_count
                       FROM carriers WHERE is_active = true ORDER BY sort_order ASC, name ASC`);

            const { rows } = await client.query(query);
            return NextResponse.json(rows);
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('[/api/carriers GET] error:', e);
        return NextResponse.json({ error: "Failed to fetch carriers" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
        const { name, agency_commission_rate, advanceable_months, default_agent_commission_rate } = await req.json();
        if (!name) return NextResponse.json({ error: 'Name is required' }, { status: 400 });

        const client = await pool.connect();
        try {
            const { rows } = await client.query(
                `INSERT INTO carriers 
                 (name, agency_commission_rate, advanceable_months, default_agent_commission_rate) 
                 VALUES ($1, $2, $3, $4) RETURNING *`,
                [
                    name.trim(),
                    agency_commission_rate || 0,
                    advanceable_months || 0,
                    default_agent_commission_rate || 0
                ]
            );
            return NextResponse.json(rows[0]);
        } catch (e: any) {
            if (e.code === '23505') return NextResponse.json({ error: 'Carrier with this name already exists' }, { status: 409 });
            throw e;
        } finally {
            client.release();
        }
    } catch (e: any) {
        console.error('[/api/carriers POST] error:', e);
        return NextResponse.json({ error: "Failed to create carrier" }, { status: 500 });
    }
}

export async function PATCH(req: Request) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
        }
        const { id, name, is_active, agency_commission_rate, advanceable_months, default_agent_commission_rate } = await req.json();
        if (!id) return NextResponse.json({ error: 'ID is required' }, { status: 400 });

        const client = await pool.connect();
        try {
            const updates = [];
            const values = [id];
            let idx = 2;

            if (name !== undefined) { updates.push(`name = $${idx++}`); values.push(name.trim()); }
            if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); values.push(is_active); }
            if (agency_commission_rate !== undefined) { updates.push(`agency_commission_rate = $${idx++}`); values.push(agency_commission_rate); }
            if (advanceable_months !== undefined) { updates.push(`advanceable_months = $${idx++}`); values.push(advanceable_months); }
            if (default_agent_commission_rate !== undefined) { updates.push(`default_agent_commission_rate = $${idx++}`); values.push(default_agent_commission_rate); }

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
        console.error('[/api/carriers PATCH] error:', e);
        return NextResponse.json({ error: "Failed to update carrier" }, { status: 500 });
    }
}
