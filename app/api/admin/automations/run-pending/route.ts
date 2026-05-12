import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { executePendingSteps } from '@/lib/services/sequence.service';
import { pool } from '@/lib/db/pool';

export async function POST(req: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ ok: false, error: { message: 'Unauthorized execution context.' } }, { status: 403 });
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            
            // Acquire Advisory Lock explicitly to prevent overlapping executions natively
            const { rows: lockRows } = await client.query(`SELECT pg_try_advisory_xact_lock(991199) as acquired`);
            if (!lockRows[0].acquired) {
                await client.query('ROLLBACK');
                return NextResponse.json({ ok: false, error: { message: 'Automation runner already executing natively.' } }, { status: 429 });
            }

            // 1. Execute Sequences
            const seqResult = await executePendingSteps(client);

            // 2. Execute Scheduled Rules
            const { evaluateScheduledAutomations } = await import('@/lib/services/automation.service');
            const schedResult = await evaluateScheduledAutomations(client);

            const summary = {
                sequences_examined: seqResult.examined || 0,
                sequences_advanced: seqResult.advanced || 0,
                sequences_failed: seqResult.failed || 0,
                scheduled_entities_examined: schedResult.examined || 0,
                scheduled_rules_fired: schedResult.fired || 0,
                scheduled_rules_skipped: schedResult.skipped || 0,
                scheduled_rules_failed: schedResult.failed || 0
            };

            await client.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                VALUES ($1, 'AUTOMATION_RUNNER_FINISHED', 'SYSTEM', 'RUN_PENDING', $2)
            `, [user.id, JSON.stringify(summary)]);

            await client.query('COMMIT');
            
            return NextResponse.json({ 
                ok: true, 
                data: summary
            });
        } catch (innerErr: any) {
            await client.query('ROLLBACK');
            
            // Log catastrophic run failure using pool directly since client is rolled back
            await pool.query(`
                INSERT INTO system_events (actor_user_id, event_type, entity_type, entity_id, payload)
                VALUES ($1, 'AUTOMATION_RUNNER_FINISHED', 'SYSTEM', 'RUN_PENDING', $2)
            `, [user.id, JSON.stringify({ error: innerErr.message, status: 'CRASHED' })]);
            
            throw innerErr;
        } finally {
            client.release();
        }

    } catch (error: any) {
        console.error('Run Pending Error:', error);
        return NextResponse.json({ ok: false, error: { message: error.message } }, { status: 500 });
    }
}
