import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { scanAndCreateSLATasks } from '@/lib/services/task.service';

export async function POST(request: NextRequest) {
    try {
        // We only require admin for manual triggering. 
        // For cron, Next.js provides auth mechanisms but for now we'll require a logged-in admin or a cron secret header.
        const authHeader = request.headers.get('authorization');
        let actorId = '00000000-0000-0000-0000-000000000000'; // System UUID 
        
        if (authHeader !== `Bearer \${process.env.CRON_SECRET}`) {
            const user = await requireUser();
            if (user.role !== 'ADMIN' && user.role !== 'OPS') {
                return NextResponse.json({ ok: false, error: { message: 'Forbidden' } }, { status: 403 });
            }
            actorId = user.id;
        }

        const stats = await scanAndCreateSLATasks(actorId);
        return NextResponse.json({ ok: true, data: stats });
    } catch (e: any) {
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
