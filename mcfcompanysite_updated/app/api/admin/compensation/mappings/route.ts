import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';
import { createMappingSchema, updateMappingSchema } from '@/lib/validators/compensation-admin';
import { writeAuditLog } from '@/lib/audit/write-audit-log';

export const dynamic = 'force-dynamic';


export async function GET(req: Request) {
    let user;
    try { user = await requireUser(); } catch(e) { return NextResponse.json({ error: 'Unauthorized' }, { status: 401 }); }
    if (!['ADMIN', 'OPS'].includes(user.role)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const client = await pool.connect();
    try {
        const url = new URL(req.url);
        const carrierId = url.searchParams.get('carrierId');
        
        let queryStr = `
            SELECT m.*, c.name as carrier_name
            FROM carrier_product_mappings m
            JOIN carriers c ON m.carrier_id = c.id
        `;
        const values: any[] = [];
        
        if (carrierId) {
            queryStr += ` WHERE m.carrier_id = $1`;
            values.push(carrierId);
        }
        
        queryStr += ` ORDER BY c.name ASC, m.crm_product_type ASC;`;

        const { rows } = await client.query(queryStr, values);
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
        const data = createMappingSchema.parse(body);

        // Check duplicate mapping
        const { rows: existing } = await client.query(
            `SELECT id FROM carrier_product_mappings WHERE carrier_id = $1 AND crm_product_type = $2 LIMIT 1`,
            [data.carrier_id, data.crm_product_type]
        );
        if (existing.length > 0) {
            return NextResponse.json({ error: 'Mapping already exists for this carrier + product type' }, { status: 400 });
        }

        const { rows } = await client.query(
            `INSERT INTO carrier_product_mappings (carrier_id, crm_product_type, schedule_product_code)
             VALUES ($1, $2, $3) RETURNING *`,
            [data.carrier_id, data.crm_product_type, data.schedule_product_code]
        );

        await writeAuditLog(client, user.id, 'MAPPING_CREATED', 'COMMISSION', rows[0].id, null, rows[0], 'UI_ADMIN');
        return NextResponse.json(rows[0]);
    } catch (e: any) {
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
        const data = updateMappingSchema.parse(body);

        const { rows: current } = await client.query(`SELECT * FROM carrier_product_mappings WHERE id = $1`, [data.id]);
        if (!current.length) return NextResponse.json({ error: 'Not found' }, { status: 404 });

        const { rows } = await client.query(
            `UPDATE carrier_product_mappings SET schedule_product_code = COALESCE($2, schedule_product_code), updated_at = NOW() WHERE id = $1 RETURNING *`,
            [data.id, data.schedule_product_code || null]
        );

        await writeAuditLog(client, user.id, 'MAPPING_UPDATED', 'COMMISSION', rows[0].id, current[0], rows[0], 'UI_ADMIN');
        return NextResponse.json(rows[0]);
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}