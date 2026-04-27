import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'OPS'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const body = await request.json();
        const { is_active, name, legal_name, owner_user_id } = body;

        const updates: string[] = [];
        const values: any[] = [];
        let index = 1;

        if (is_active !== undefined) {
            updates.push(`is_active = $${index++}`);
            values.push(is_active);
        }
        if (name !== undefined) {
            updates.push(`name = $${index++}`);
            values.push(name);
        }
        if (legal_name !== undefined) {
            updates.push(`legal_name = $${index++}`);
            values.push(legal_name);
        }
        if (owner_user_id !== undefined) {
            updates.push(`owner_user_id = $${index++}`);
            values.push(owner_user_id);
        }

        if (updates.length === 0) {
            return NextResponse.json({ ok: false, error: { message: 'No fields to update' } }, { status: 400 });
        }

        updates.push(`updated_at = NOW()`);
        values.push(params.id);

        const client = await pool.connect();
        try {
            const { rows } = await client.query(`
                UPDATE organizations 
                SET ${updates.join(', ')} 
                WHERE id = $${index} 
                RETURNING *
            `, values);
            
            if (rows.length === 0) {
                return NextResponse.json({ ok: false, error: { message: 'Organization not found' } }, { status: 404 });
            }

            return NextResponse.json({ ok: true, agency: rows[0] });
        } finally {
            client.release();
        }
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
