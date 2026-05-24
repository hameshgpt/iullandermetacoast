import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { PaidMediaAutoResolverService } from '@/lib/services/paid-media-auto-resolver.service';

export async function POST(request: NextRequest) {
    const client = await pool.connect();
    try {
        const body = await request.json();
        const { suggestions, action } = body;
        const actorUserId = request.headers.get('x-user-id') || '00000000-0000-0000-0000-000000000000';

        await client.query('BEGIN');

        let suggestionsToApply = [];

        if (action === 'BULK_APPLY_HIGH_CONFIDENCE') {
            // Fetch suggested mappings from the database dynamically and filter for HIGH confidence
            const allSuggestions = await PaidMediaAutoResolverService.suggestMappings(client);
            suggestionsToApply = allSuggestions.filter(s => s.confidence === 'HIGH');
        } else if (Array.isArray(suggestions)) {
            suggestionsToApply = suggestions;
        } else {
            return NextResponse.json({ ok: false, error: 'Invalid payload: suggestions array or action is required' }, { status: 400 });
        }

        if (suggestionsToApply.length === 0) {
            await client.query('COMMIT');
            return NextResponse.json({ ok: true, successCount: 0, spendAllocated: 0, message: 'No suggestions to apply' });
        }

        const { successCount, spendAllocated } = await PaidMediaAutoResolverService.applyMappings(client, suggestionsToApply, actorUserId);

        await client.query('COMMIT');
        return NextResponse.json({ ok: true, successCount, spendAllocated });
    } catch (e: any) {
        await client.query('ROLLBACK');
        console.error('Failed to bulk-apply mapping suggestions:', e);
        return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
    } finally {
        client.release();
    }
}
