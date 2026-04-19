import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { convertCandidateToAgent } from '@/lib/services/recruiting.service';
import { convertToAgentSchema } from '@/lib/validators/recruiting';

export const dynamic = 'force-dynamic';


export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        // Only Admin, Manager, or Recruiter can authorize a real AGENT user.
        if (!['ADMIN', 'MANAGER', 'RECRUITER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Only Admins, Managers, and Recruiters can finalize user creation.', code: 'FORBIDDEN' } }, { status: 403 });
        }
        
        const body = await req.json();
        const dto = convertToAgentSchema.parse(body);
        
        const data = await convertCandidateToAgent(user, params.id, dto);
        return NextResponse.json({ ok: true, data });
        
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: (['VALIDATION_ERROR', 'UNAUTHORIZED', 'FORBIDDEN', 'NOT_FOUND', 'CONFLICT', 'BUSINESS_RULE_VIOLATION'].includes(e.code) ? e.message : 'An unexpected server error occurred'), code: e.code } }, { status: e.status || 500 });
    }
}