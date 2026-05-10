import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        
        const scope = searchParams.get('scope') || 'all'; // 'mine', 'org', 'all'
        const status = searchParams.get('status') || undefined;
        const limit = parseInt(searchParams.get('limit') || '50', 10);
        const offset = parseInt(searchParams.get('offset') || '0', 10);
        const sortBy = searchParams.get('sort_by') || 'created_at_desc'; 
        
        // Whitelist Sort Options
        const validSorts = ['created_at_desc', 'due_at_asc', 'priority_desc', 'status_asc'];
        const safeSort = validSorts.includes(sortBy) ? sortBy : 'created_at_desc';

        let query = `
            SELECT t.*, u.first_name, u.last_name, o.name as org_name, COUNT(*) OVER() as full_count
            FROM tasks t
            LEFT JOIN users u ON t.assigned_user_id = u.id
            JOIN organizations o ON t.organization_id = o.id
            WHERE 1=1
        `;
        const params: any[] = [];

        // Scoping Logic
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role === 'ORG_AGENT') {
                // Agents only see tasks assigned to them or created by them
                params.push(user.id);
                query += ` AND (t.assigned_user_id = $${params.length} OR t.created_by_user_id = $${params.length})`;
            } else {
                // Owners/Admins/Managers see their org tasks. If 'mine', filter to assigned
                params.push(user.organization_id);
                query += ` AND t.organization_id = $${params.length}`;
                
                if (scope === 'mine') {
                    params.push(user.id);
                    query += ` AND t.assigned_user_id = $${params.length}`;
                }
            }
        } else {
            // ADMIN/OPS
            if (scope === 'mine') {
                params.push(user.id);
                query += ` AND t.assigned_user_id = $${params.length}`;
            }
        }

        if (status) {
            params.push(status);
            query += ` AND t.status = $${params.length}`;
        }

        // Dynamic Sorting via Safelist
        if (safeSort === 'due_at_asc') {
            query += ` ORDER BY t.due_at ASC NULLS LAST`;
        } else if (safeSort === 'priority_desc') {
            query += ` ORDER BY 
                CASE t.priority 
                    WHEN 'CRITICAL' THEN 1 
                    WHEN 'HIGH' THEN 2 
                    WHEN 'MEDIUM' THEN 3 
                    WHEN 'LOW' THEN 4 
                END ASC, t.created_at DESC`;
        } else if (safeSort === 'status_asc') {
            query += ` ORDER BY t.status ASC, t.created_at DESC`;
        } else {
            // Default to created_at_desc
            query += ` ORDER BY t.created_at DESC`;
        }

        // Pagination
        params.push(limit);
        query += ` LIMIT $${params.length}`;
        params.push(offset);
        query += ` OFFSET $${params.length}`;

        const { rows } = await pool.query(query, params);
        
        const totalCount = parseInt(rows[0]?.full_count || '0', 10);
        
        // Strip full_count from individual rows
        const cleanedRows = rows.map(r => {
            const { full_count, ...rest } = r;
            return rest;
        });
        
        // Return pagination metadata alongside data
        return NextResponse.json({ 
            ok: true, 
            data: cleanedRows,
            meta: { limit, offset, total_count: totalCount, has_more: offset + limit < totalCount }
        });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await requireUser();
        const body = await request.json();

        // Agents cannot create tasks globally, only ORG_OWNER+ or ADMIN
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            if (user.membership_role === 'ORG_AGENT') {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
            if (body.organization_id !== user.organization_id) {
                return NextResponse.json({ ok: false, error: { message: 'Cross-organization modification denied.' } }, { status: 403 });
            }
        }

        const { createTask } = await import('@/lib/services/task.service');
        const res = await createTask({
            organization_id: body.organization_id,
            assigned_user_id: body.assigned_user_id,
            source: 'MANUAL',
            task_type: body.task_type,
            priority: body.priority,
            due_at: body.due_at,
            title: body.title,
            description: body.description,
            created_by_user_id: user.id
        }, user.id);

        return NextResponse.json({ ok: true, data: res });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}