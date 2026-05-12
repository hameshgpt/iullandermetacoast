import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        
        // Ensure user is an ORG_ADMIN or ORG_OWNER
        if (user.membership_role !== 'ORG_ADMIN' && user.membership_role !== 'ORG_OWNER') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.toLowerCase() || '';
        const limit = parseInt(searchParams.get('limit') || '50', 10);
        const offset = parseInt(searchParams.get('offset') || '0', 10);

        let queryParams: any[] = [user.organization_id];
        let whereClause = `WHERE om.organization_id = $1 AND om.is_active = true`;

        if (search) {
            whereClause += ` AND (LOWER(u.first_name) LIKE $2 OR LOWER(u.last_name) LIKE $2 OR LOWER(u.email) LIKE $2)`;
            queryParams.push(`%${search}%`);
        }

        const countQuery = `
            SELECT COUNT(*) as total
            FROM users u
            JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
            ${whereClause}
        `;
        const { rows: countRows } = await pool.query(countQuery, queryParams);
        const totalCount = parseInt(countRows[0].total, 10);

        const dataQuery = `
            SELECT u.id, u.first_name, u.last_name, u.email, u.status, u.role, 
                   om.membership_role, om.created_at as joined_at,
                   m.first_name as manager_first_name, m.last_name as manager_last_name
            FROM users u
            JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
            LEFT JOIN users m ON om.reports_to_user_id = m.id
            ${whereClause}
            ORDER BY u.last_name ASC
            LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
        `;

        const { rows } = await pool.query(dataQuery, [...queryParams, limit, offset]);

        return NextResponse.json({ ok: true, data: { team: rows, total_count: totalCount, limit, offset } });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
