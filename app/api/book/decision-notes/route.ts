import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { BookWorkspaceService } from '@/lib/services/book-workspace.service';

export async function GET(request: Request) {
    try {
        const user = await requireUser();
        const { searchParams } = new URL(request.url);
        
        const alert_id = searchParams.get('alert_id');
        const entity_type = searchParams.get('entity_type');
        const entity_id = searchParams.get('entity_id');

        let notes = [];
        if (alert_id) {
            notes = await BookWorkspaceService.getAlertNotes(user as any, alert_id);
        } else if (entity_type && entity_id) {
            notes = await BookWorkspaceService.getEntityNotes(user as any, entity_type, entity_id);
        }

        return NextResponse.json({ ok: true, data: notes });
    } catch (e: any) {
        console.error('GET /api/book/decision-notes Error', e);
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const user = await requireUser();
        const { target_type, alert_id, entity_type, entity_id, note } = await request.json();
        
        let createdNote;
        if (target_type === 'ALERT') {
            createdNote = await BookWorkspaceService.addAlertNote(user as any, alert_id, note);
        } else if (target_type === 'ENTITY') {
            createdNote = await BookWorkspaceService.addEntityNote(user as any, entity_type, entity_id, note);
        } else {
            throw new Error("Invalid target_type");
        }

        return NextResponse.json({ ok: true, data: createdNote });
    } catch (e: any) {
        console.error('POST /api/book/decision-notes Error', e);
        return NextResponse.json({ ok: false, error: { message: e.message } }, { status: 500 });
    }
}
