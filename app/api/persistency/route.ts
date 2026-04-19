import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { getPersistencyMetrics } from '@/lib/services/persistency.service';

export const dynamic = 'force-dynamic';


export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        const targetAgentId = searchParams.get('agentId') || undefined;

        // Verify bounds
        if (user.role === 'AGENT' && targetAgentId && targetAgentId !== user.id) {
             return NextResponse.json({ ok: false, error: { message: 'Unauthorized bounds', code: 'UNAUTHORIZED' }}, { status: 401 });
        }

        const metrics = await getPersistencyMetrics(user, targetAgentId);

        return NextResponse.json({ ok: true, data: metrics });
    } catch (error: any) {
        console.error('Persistency API Error:', error.message);
        if (error.message.includes('Unauthorized')) {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized', code: 'UNAUTHORIZED' } }, { status: 401 });
        }
        return NextResponse.json({ ok: false, error: { message: (error.code ? error.message : 'An unexpected server error occurred'), code: 'INTERNAL_ERROR' } }, { status: 500 });
    }
}