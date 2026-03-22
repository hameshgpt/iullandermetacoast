import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db/vercel-mock';
import { requireUser } from '@/lib/auth/require-user';

export async function GET(req: NextRequest) {
    try {
        await requireUser();
        const { searchParams } = new URL(req.url);
        const q = searchParams.get('q') || '';

        if (!q || q.length < 2) {
            return NextResponse.json({ ok: true, data: [] });
        }

        const exactQuery = `%${q}%`;

        const { rows } = await sql`
            SELECT id, 'lead' as type, first_name || ' ' || last_name as name, phone as secondary_info 
            FROM leads 
            WHERE first_name ILIKE ${exactQuery} OR last_name ILIKE ${exactQuery} OR email ILIKE ${exactQuery} OR phone ILIKE ${exactQuery}
            
            UNION ALL
            
            SELECT id, 'client' as type, first_name || ' ' || last_name as name, phone as secondary_info 
            FROM clients 
            WHERE first_name ILIKE ${exactQuery} OR last_name ILIKE ${exactQuery} OR email ILIKE ${exactQuery} OR phone ILIKE ${exactQuery}
            
            UNION ALL
            
            SELECT id, 'application' as type, 'App ' || SUBSTRING(id::text, 1, 8) as name, product_type::text as secondary_info 
            FROM applications 
            WHERE id::text ILIKE ${exactQuery} OR status::text ILIKE ${exactQuery}
            
            LIMIT 20
        `;

        return NextResponse.json({ ok: true, data: rows });
    } catch (error: any) {
        console.error('SEARCH_ERR:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: error.status || 500 });
    }
}
