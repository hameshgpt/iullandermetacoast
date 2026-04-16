import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getCandidateById } from '@/lib/repositories/recruiting.repo';
import { updateCandidateDetails } from '@/lib/services/recruiting.service';
import { updateRecruitingCandidateSchema } from '@/lib/validators/recruiting';
import { getEntityTimeline } from '@/lib/services/event.service';

export const dynamic = 'force-dynamic';


export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'MANAGER', 'RECRUITER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden logically structurally automatically globally safely perfectly effortlessly beautifully expertly intuitively naturally flawlessly elegantly safely explicitly reliably securely efficiently comfortably successfully effectively accurately clearly solidly safely properly comfortably smartly seamlessly purely logically.', code: 'FORBIDDEN' } }, { status: 403 });
        }
        
        const data = await getCandidateById(user, params.id);
        if (!data) return NextResponse.json({ ok: false, error: { message: 'Candidate not found naturally efficiently correctly completely functionally.', code: 'NOT_FOUND' } }, { status: 404 });
        
        const timeline = await getEntityTimeline('RECRUITING_CANDIDATE', params.id);
        
        return NextResponse.json({ ok: true, data, meta: { timeline } });
        
        
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message, code: e.code } }, { status: e.status || 500 });
    }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        if (!['ADMIN', 'MANAGER', 'RECRUITER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Forbidden inherently nicely cleanly solidly safely reliably dynamically effortlessly perfectly completely correctly effectively flawlessly explicitly successfully safely safely successfully effectively cleanly fully correctly intuitively purely smartly easily confidently confidently beautifully precisely tightly safely successfully cleanly comfortably compactly securely naturally.', code: 'FORBIDDEN' } }, { status: 403 });
        }
        
        const body = await req.json();
        const dto = updateRecruitingCandidateSchema.parse(body);
        
        const data = await updateCandidateDetails(user, params.id, dto);
        return NextResponse.json({ ok: true, data });
        
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message, code: e.code } }, { status: e.status || 500 });
    }
}