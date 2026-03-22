import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { sql } from '@/lib/db/vercel-mock';

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        
        const { rows } = await sql`
            UPDATE system_notifications
            SET read = TRUE
            WHERE id = ${params.id} AND user_id = ${user.id}
            RETURNING id, read as is_read
        `;
        
        if (rows.length === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        
        return NextResponse.json({ success: true, notification: rows[0] });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
