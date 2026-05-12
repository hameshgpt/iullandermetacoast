import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookWorkspaceService } from '@/lib/services/book-workspace.service';

export async function GET() {
    try {
        const user = await requireUser();
        const watchlist = await BookWorkspaceService.getWatchlist(user as any);
        return NextResponse.json({ ok: true, data: watchlist });
    } catch (e: any) {
        console.error('GET /api/book/watchlist Error', e);
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        const { entity_type, entity_id, metadata } = await request.json();
        
        const item = await BookWorkspaceService.addToWatchlist(user as any, entity_type, entity_id, metadata || {});
        return NextResponse.json({ ok: true, data: item });
    } catch (e: any) {
        console.error('POST /api/book/watchlist Error', e);
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
