import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookWorkspaceService } from '@/lib/services/book-workspace.service';

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
    try {
        const user = await requireUser();
        const item = await BookWorkspaceService.removeFromWatchlist(user as any, params.id);
        return NextResponse.json({ ok: true, data: item });
    } catch (e: any) {
        console.error('DELETE /api/book/watchlist/[id] Error', e);
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
