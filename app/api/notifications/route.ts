import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { sql } from '@/lib/db/vercel-mock';

export const dynamic = 'force-dynamic';

export async function GET() {
    try {
        const user = await requireUser();
        
        const { rows } = await sql`
            SELECT id, type, title, message, read as is_read, created_at
            FROM system_notifications
            WHERE user_id = ${user.id}
            ORDER BY created_at DESC
            LIMIT 50
        `;
        
        return NextResponse.json({ notifications: rows, unreadCount: rows.filter((r: any) => !r.is_read).length });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
