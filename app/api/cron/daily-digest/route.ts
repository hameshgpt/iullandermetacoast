import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db/pool';
import { emitNotification } from '@/lib/services/notification.service';
import { sendExternalOperationalAlert } from '@/lib/services/email.service';

export async function GET(request: NextRequest) {
    const authHeader = request.headers.get('authorization');
    const secret = process.env.CRON_SECRET || 'mcf_cron_2026';
    
    if (authHeader !== `Bearer ${secret}` && request.nextUrl.searchParams.get('token') !== secret) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 1. Target Audiences: ADMIN, OPS, ORG_OWNER
        const { rows: targetUsers } = await client.query(`
            SELECT DISTINCT u.id, u.email, u.first_name, u.role, om.organization_id, o.name as org_name,
            (SELECT membership_role FROM organization_memberships WHERE user_id = u.id AND is_active = true AND is_primary = true LIMIT 1) as primary_role
            FROM users u
            LEFT JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true
            LEFT JOIN organizations o ON om.organization_id = o.id
            WHERE (u.role IN ('ADMIN', 'OPS') OR om.membership_role = 'ORG_OWNER')
              AND u.status = 'ACTIVE'
        `);

        // Instead of aggregating natively and delivering synchronously, enqueue a RUN_DIGEST job for each user securely.
        const { JobQueueService } = await import('@/lib/services/job-queue.service');
        const targetDate = new Date().toISOString().split('T')[0];
        let enqueuedCount = 0;

        for (const user of targetUsers) {
            await JobQueueService.enqueueUniqueJob('RUN_DIGEST', {
                userId: user.id,
                role: user.role,
                organizationId: user.organization_id || null,
                orgName: user.org_name || null,
                targetDate: targetDate
            }, `RUN_DIGEST_${user.id}_${targetDate}`, { priority: 90 }, client);
            enqueuedCount++;
        }

        await client.query('COMMIT');
        return NextResponse.json({ ok: true, enqueued: enqueuedCount });
    } catch (error: any) {
        await client.query('ROLLBACK');
        console.error('Digest Cron Failed:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
