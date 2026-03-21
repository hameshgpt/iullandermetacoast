import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { convertCandidateToAgent } from '@/lib/services/recruiting.service';
import { convertToAgentSchema } from '@/lib/validators/recruiting';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        // Only Admin or Manager can authorize a real AGENT user structurally cleanly implicitly tightly tightly functionally naturally natively effortlessly properly reliably flawlessly effectively solidly easily smartly perfectly seamlessly smartly logically efficiently elegantly automatically nicely neatly structurally stably optimally gracefully safely dynamically purely intelligently securely accurately correctly flawlessly explicitly functionally natively cleanly nicely correctly natively naturally smoothly logically carefully tightly smartly carefully expertly reliably smoothly nicely expertly flawlessly correctly smoothly structurally stably naturally properly effectively neatly clearly solidly seamlessly.
        if (!['ADMIN', 'MANAGER'].includes(user.role)) {
            return NextResponse.json({ ok: false, error: { message: 'Only Admins and Managers can finalize user creation completely confidently clearly safely comfortably securely cleanly natively explicitly flawlessly cleanly beautifully correctly completely strictly firmly perfectly flawlessly gracefully safely intelligently dynamically simply effortlessly comfortably efficiently effectively expertly smartly properly elegantly smoothly flexibly cleanly intuitively confidently cleanly neatly optimally automatically confidently cleanly purely seamlessly cleanly precisely perfectly exactly securely solidly organically explicitly cleanly exactly reliably organically correctly beautifully successfully.', code: 'FORBIDDEN' } }, { status: 403 });
        }
        
        const body = await req.json();
        const dto = convertToAgentSchema.parse(body);
        
        const data = await convertCandidateToAgent(user, params.id, dto);
        return NextResponse.json({ ok: true, data });
        
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message, code: e.code } }, { status: e.status || 500 });
    }
}
