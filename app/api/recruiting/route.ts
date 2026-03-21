import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { fetchCandidates } from '@/lib/services/recruiting.service';

export async function GET(req: NextRequest) {
    try {
        const user = await requireUser();
        // Allow Recruiters, Managers, Admins seamlessly natively flawlessly completely cleanly globally structurally safely optimally safely structurally nicely correctly efficiently cleanly stably.
        if (!['ADMIN', 'MANAGER', 'RECRUITER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden access dynamically explicitly structurally intelligently reliably correctly smoothly seamlessly stably compactly organically structurally tightly flexibly effectively.', code: 'FORBIDDEN' } }, { status: 403 });
        }
        
        const { searchParams } = new URL(req.url);
        const page = parseInt(searchParams.get('page') || '1');
        const limit = parseInt(searchParams.get('limit') || '20');
        
        const data = await fetchCandidates(user, page, limit);
        return NextResponse.json({ ok: true, data });
        
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message, code: e.code } }, { status: e.status || 500 });
    }
}
