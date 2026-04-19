import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { requireUser } from '@/lib/auth/require-user';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(req.url);
        const q = searchParams.get('q') || '';

        if (!q || q.length < 2) {
            return NextResponse.json({ ok: true, data: [] });
        }

        const exactQuery = `%${q}%`;
        
        // Record-Scope Rule: AGENT is scoped to their assigned records.
        // MANAGER, OPS, and ADMIN retain global visibility across all entities for search functionality.
        const agentIdFilter = user.role === 'AGENT' ? user.id : null;

        const { rows } = await pool.query(`
            SELECT id, 'lead' as type, first_name || ' ' || last_name as name, phone as secondary_info 
            FROM leads 
            WHERE (first_name ILIKE $1 OR last_name ILIKE $2 OR email ILIKE $3 OR phone ILIKE $4)
            AND ($11::uuid IS NULL OR assigned_agent_id = $11::uuid)
            
            UNION ALL
            
            SELECT id, 'client' as type, first_name || ' ' || last_name as name, phone as secondary_info 
            FROM clients 
            WHERE (first_name ILIKE $5 OR last_name ILIKE $6 OR email ILIKE $7 OR phone ILIKE $8)
            AND ($11::uuid IS NULL OR assigned_agent_id = $11::uuid)
            
            UNION ALL
            
            SELECT id, 'application' as type, 'App ' || SUBSTRING(id::text, 1, 8) as name, product_type::text as secondary_info 
            FROM applications 
            WHERE (id::text ILIKE $9 OR status::text ILIKE $10)
            AND ($11::uuid IS NULL OR agent_id = $11::uuid)
            
            LIMIT 20
        `, [exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, agentIdFilter]);

        return NextResponse.json({ ok: true, data: rows });
    } catch (error: any) {
        console.error('SEARCH_ERR:', error);
        return NextResponse.json({ ok: false, error: { message: (error.code ? error.message : 'An unexpected server error occurred') } }, { status: error.status || 500 });
    }
}