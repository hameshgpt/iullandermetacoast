import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        const { searchParams } = new URL(request.url);
        const cursor = searchParams.get('cursor');
        const limit = parseInt(searchParams.get('limit') || '50', 10);

        let query = `
            SELECT id, type, title, message, read as is_read, created_at, category, signal, link_target
            FROM system_notifications
            WHERE user_id = $1
        `;
        let params: any[] = [user.id];

        if (cursor) {
            const parts = cursor.split('|');
            if (parts.length === 2) {
                const cursorDate = new Date(parts[0]);
                const cursorId = parts[1];
                query += ` AND (created_at < $2 OR (created_at = $2 AND id < $3))`;
                params.push(cursorDate, cursorId);
            }
        }

        query += ` ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1}`;
        params.push(limit + 1); // Fetch one extra to determine next_cursor

        const { rows } = await pool.query(query, params);
        
        let nextCursor = null;
        if (rows.length > limit) {
            const lastItem = rows[limit - 1];
            nextCursor = `${lastItem.created_at.toISOString()}|${lastItem.id}`;
            rows.pop(); // remove the extra row
        }

        
        // For unreadCount, we want the total unread for the user, not just this page
        const { rows: unreadRows } = await pool.query(`SELECT COUNT(*) as cnt FROM system_notifications WHERE user_id = $1 AND read = false`, [user.id]);
        
        return NextResponse.json({ ok: true, data: { notifications: rows, nextCursor, unreadCount: parseInt(unreadRows[0].cnt) } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
