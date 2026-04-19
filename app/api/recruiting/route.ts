import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { fetchCandidates } from '@/lib/services/recruiting.service';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'MANAGER', 'RECRUITER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden', code: 'FORBIDDEN' } }, { status: 403 });
        }
        
        const { searchParams } = new URL(req.url);
        const page = parseInt(searchParams.get('page') || '1');
        const limit = parseInt(searchParams.get('limit') || '20');
        const stage = searchParams.get('stage') || undefined;
        
        const data = await fetchCandidates(user, page, limit, stage);
        return NextResponse.json({ ok: true, data });
        
    } catch (e: any) {
        console.error('[API /api/recruiting] ERROR:', e.message, e.stack?.split('\n').slice(0, 3).join(' '));
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: e.code } }, { status: e.status || 500 });
    }
}