import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool } from '@/lib/db/pool';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        const searchParams = request.nextUrl.searchParams;
        const scope = searchParams.get('scope') || 'META_COAST_INTERNAL';
        
        // Admins can see internal templates. Agency owners see downline templates.
        if (scope === 'META_COAST_INTERNAL' && user.role !== 'ADMIN') {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }

        const res = await pool.query(`
            SELECT * FROM comp_payout_templates 
            WHERE template_scope = $1 AND is_active = true
            ORDER BY payout_percent ASC
        `, [scope]);

        return NextResponse.json({ ok: true, templates: res.rows });
    } catch (e: any) {
        console.error('GET Comp Templates error:', e);
        return NextResponse.json({ ok: false, error: { message: e.message, code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}
