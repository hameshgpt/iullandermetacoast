import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { CommunicationService } from '@/lib/services/communication.service';
import { pool } from '@/lib/db/pool';

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        const body = await req.json();

        // Basic permissions: any authenticated user can log a communication, 
        // provided they associate it with their org (which the system does automatically).
        
        const comm = await CommunicationService.logCommunication({
            organization_id: user.organization_id!,
            created_by_user_id: user.id,
            assigned_user_id: body.assigned_user_id || user.id,
            communication_type: body.communication_type,
            direction: body.direction,
            subject: body.subject,
            body: body.body,
            summary: body.summary,
            outcome: body.outcome,
            status: body.status || 'LOGGED',
            occurred_at: body.occurred_at ? new Date(body.occurred_at) : new Date(),
            metadata: body.metadata,
            links: body.links || []
        });

        // Audit log
        await pool.query(`
            INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
            VALUES ($1, 'COMMUNICATION_LOGGED', 'COMMUNICATION', $2, $3)
        `, [user.id, comm.id, JSON.stringify({ type: comm.communication_type, links: body.links })]);

        return NextResponse.json({ ok: true, data: comm });
    } catch (error: any) {
        console.error('Create Communication Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 400 });
    }
}

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(req.url);
        
        let orgId: string | null = user.organization_id!;
        if ((user.role as string) === 'ADMIN' || (user.role as string) === 'OPS') {
            orgId = searchParams.get('organization_id') || null;
        } else if (user.membership_role === 'ORG_AGENT' && (user.role as string) !== 'ADMIN' && (user.role as string) !== 'OPS') {
            // Agents can only fetch their OWN explicit communications from this global route.
            // (They fetch entity timelines via the entity route).
            const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10), 1), 100);
            const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);
            
            const query = `
                SELECT c.*, u.first_name || ' ' || u.last_name as created_by_name
                FROM communications c
                JOIN users u ON c.created_by_user_id = u.id
                WHERE c.organization_id = $1 AND c.created_by_user_id = $2
                ORDER BY c.occurred_at DESC
                LIMIT $3 OFFSET $4
            `;
            const { rows } = await pool.query(query, [orgId, user.id, limit, offset]);

            const countQuery = `
                SELECT COUNT(*) 
                FROM communications c
                WHERE c.organization_id = $1 AND c.created_by_user_id = $2
            `;
            const { rows: countRows } = await pool.query(countQuery, [orgId, user.id]);
            const total_count = parseInt(countRows[0].count, 10);
            const has_more = offset + limit < total_count;

            return NextResponse.json({ 
                ok: true, 
                data: rows,
                meta: { limit, offset, total_count, has_more }
            });
        }

        const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '50', 10), 1), 100);
        const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10), 0);

        const query = `
            SELECT c.*, u.first_name || ' ' || u.last_name as created_by_name
            FROM communications c
            JOIN users u ON c.created_by_user_id = u.id
            WHERE ($1::uuid IS NULL OR c.organization_id = $1::uuid)
            ORDER BY c.occurred_at DESC
            LIMIT $2 OFFSET $3
        `;
        const { rows } = await pool.query(query, [orgId, limit, offset]);

        const countQuery = `
            SELECT COUNT(*) 
            FROM communications c
            WHERE ($1::uuid IS NULL OR c.organization_id = $1::uuid)
        `;
        const { rows: countRows } = await pool.query(countQuery, [orgId]);

        const total_count = parseInt(countRows[0].count, 10);
        const has_more = offset + limit < total_count;

        return NextResponse.json({ 
            ok: true, 
            data: rows,
            meta: { limit, offset, total_count, has_more }
        });
    } catch (error: any) {
        console.error('List Communications Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
