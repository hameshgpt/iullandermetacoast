import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { createScheduleSchema, updateScheduleSchema } from '@/lib/validators/compensation-admin';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';


export async function GET(req: Request) {
    let user;
    try { user = await requireUser(); } catch(e) { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const mappingId = searchParams.get('mapping_id');
    const carrierId = searchParams.get('carrierId');
    const activeOnly = searchParams.get('active_only') === 'true';

    const client = await pool.connect();
    try {
        let q = `
            SELECT s.*, m.schedule_product_code, m.crm_product_type, c.name as carrier_name
            FROM compensation_schedules s
            JOIN carrier_product_mappings m ON s.carrier_product_mapping_id = m.id
            JOIN carriers c ON m.carrier_id = c.id
            WHERE 1=1
        `;
        const params: any[] = [];
        let pidx = 1;

        if (mappingId) {
            q += ` AND s.carrier_product_mapping_id = $${pidx++}`;
            params.push(mappingId);
        }
        if (carrierId) {
            q += ` AND c.id = $${pidx++}`;
            params.push(carrierId);
        }
        if (activeOnly) {
            q += ` AND (s.effective_end_date IS NULL OR s.effective_end_date >= CURRENT_DATE)`;
        }

        q += ` ORDER BY c.name ASC, m.crm_product_type ASC, s.contract_level DESC, s.effective_start_date DESC;`;

        const { rows } = await client.query(q, params);
        return NextResponse.json(rows);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function POST(req: Request) {
    let user;
    try { user = await requireUser(); } catch(e) { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const client = await pool.connect();
    try {
        const body = await req.json();
        const data = createScheduleSchema.parse(body);

        await client.query('BEGIN');

        // 1. Overlap Validation
        // Two active rules cannot share identical contract_level, term, variant, age block, AND bounding dates.
        const startRaw = data.effective_start_date || new Date().toISOString().split('T')[0];
        
        let overlapQuery = `
            SELECT id FROM compensation_schedules
            WHERE carrier_product_mapping_id = $1
              AND contract_level = $2
              AND (effective_end_date IS NULL OR effective_end_date >= CURRENT_DATE)
        `;
        const oParams: any[] = [data.carrier_product_mapping_id, data.contract_level];
        let oIdx = 3;

        // Age bounds match exactly if they intersect
        if (data.min_age !== null && data.min_age !== undefined) {
             overlapQuery += ` AND (min_age <= $${oIdx} AND max_age >= $${oIdx + 1})`;
             oParams.push(data.max_age || 150, data.min_age);
             oIdx += 2;
        } else {
             overlapQuery += ` AND min_age = 0 AND max_age = 150`;
        }

        // Term Match
        if (data.term_years) {
            overlapQuery += ` AND term_years = $${oIdx++}`;
            oParams.push(data.term_years);
        } else {
            overlapQuery += ` AND term_years IS NULL`;
        }

        // Variant Match
        if (data.product_variant) {
            overlapQuery += ` AND product_variant = $${oIdx++}`;
            oParams.push(data.product_variant);
        } else {
            overlapQuery += ` AND product_variant IS NULL`;
        }

        // Date Bounding Intercept
        // Check if existing records overlap with the requested [start, end(or infinity)] block
        const endStr = data.effective_end_date ? `'${data.effective_end_date}'::date` : `'9999-12-31'::date`;
        overlapQuery += ` AND (effective_start_date <= ${endStr} AND (effective_end_date IS NULL OR effective_end_date >= $${oIdx}))`;
        oParams.push(startRaw);

        const { rows: collisions } = await client.query(overlapQuery, oParams);

        if (collisions.length > 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ 
                error: 'Overlap Error: A schedule for these exact parameters already exists in this effective date window. You must end-date the previous row first.',
                colliding_id: collisions[0].id
            }, { status: 400 });
        }

        // 2. Insert row
        const { rows } = await client.query(
            `INSERT INTO compensation_schedules (
                carrier_product_mapping_id, contract_level, agency_comp_percent, advance_months,
                min_age, max_age, term_years, product_variant,
                effective_start_date, effective_end_date
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
            [
                data.carrier_product_mapping_id, data.contract_level, data.agency_comp_percent, data.advance_months,
                data.min_age ?? 0, data.max_age ?? 150, data.term_years ?? null, data.product_variant ?? null,
                startRaw, data.effective_end_date ?? null
            ]
        );

        await writeAuditLog(client, user.id, 'COMP_SCHEDULE_CREATED', 'CARRIERS', rows[0].id, null, rows[0], 'UI_ADMIN');
        
        await client.query('COMMIT');
        return NextResponse.json(rows[0]);
    } catch (e: any) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function PATCH(req: Request) {
    let user;
    try { user = await requireUser(); } catch(e) { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const client = await pool.connect();
    try {
        const body = await req.json();
        const data = updateScheduleSchema.parse(body);

        const { rows: current } = await client.query(`SELECT * FROM compensation_schedules WHERE id = $1`, [data.id]);
        if (!current.length) return NextResponse.json({ error: 'Not found' }, { status: 404 });

        let updates: string[] = [];
        let params: any[] = [data.id];
        let idx = 2;

        if (data.is_active !== undefined) {
            updates.push(`is_active = $${idx++}`);
            params.push(data.is_active);
        }
        if (data.effective_end_date !== undefined) {
            updates.push(`effective_end_date = $${idx++}`);
            params.push(data.effective_end_date);
        }

        if (updates.length === 0) return NextResponse.json(current[0]);

        updates.push(`updated_at = NOW()`);
        
        const { rows } = await client.query(
            `UPDATE compensation_schedules SET ${updates.join(', ')} WHERE id = $1 RETURNING *`,
            params
        );

        await writeAuditLog(client, user.id, 'COMP_SCHEDULE_UPDATED', 'CARRIERS', current[0].carrier_product_mapping_id, current[0], rows[0], 'UI_ADMIN');
        return NextResponse.json(rows[0]);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}