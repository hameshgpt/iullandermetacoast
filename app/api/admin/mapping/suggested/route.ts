import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { PaidMediaAutoResolverService } from '@/lib/services/paid-media-auto-resolver.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
    const client = await pool.connect();
    try {
        const suggestions = await PaidMediaAutoResolverService.suggestMappings(client);
        return NextResponse.json({ ok: true, data: suggestions });
    } catch (e: any) {
        console.error('Failed to get mapping suggestions:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}
