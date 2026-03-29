import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { requireUser } from '@/lib/auth/require-user';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        await requireUser();
        const { searchParams } = new URL(req.url);
        const q = searchParams.get('q') || '';

        if (!q || q.length < 2) {
            return NextResponse.json({ ok: true, data: [] });
        }

        const exactQuery = `%${q}%`;

        const { rows } = await pool.query(`
            SELECT id, 'lead' as type, first_name || ' ' || last_name as name, phone as secondary_info 
            FROM leads 
            WHERE first_name ILIKE $1 OR last_name ILIKE $2 OR email ILIKE $3 OR phone ILIKE $4
            
            UNION ALL
            
            SELECT id, 'client' as type, first_name || ' ' || last_name as name, phone as secondary_info 
            FROM clients 
            WHERE first_name ILIKE $5 OR last_name ILIKE $6 OR email ILIKE $7 OR phone ILIKE $8
            
            UNION ALL
            
            SELECT id, 'application' as type, 'App ' || SUBSTRING(id::text, 1, 8) as name, product_type::text as secondary_info 
            FROM applications 
            WHERE id::text ILIKE $9 OR status::text ILIKE $10
            
            LIMIT 20
        `, [exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery, exactQuery]);

        return NextResponse.json({ ok: true, data: rows });
    } catch (error: any) {
        console.error('SEARCH_ERR:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.status || 500 });
    }
}