import { PoolClient } from 'pg';
import { pool } from '@/lib/db/pool';
import { AppUser } from '@/lib/db/with-db-session';
import { createTaskService } from './tasks.service';
import { fetchWorkloadMetrics } from '../repositories/workload.repo';
import { dispatchNotification } from './notifications.service';

/**
 * Executes JIT Idempotency natively attempting to secure an execution lock gracefully.
 * Returns True if execution is permitted, False if duplicative.
 */
async function acquireAutomationLock(client: PoolClient | null, ruleName: string, entityType: string, entityId: string, periodKey: string): Promise<boolean> {
    if (client) {
        const { rowCount } = await client.query(`
            INSERT INTO automation_logs (rule_name, linked_entity_type, linked_entity_id, period_key, action_taken)
            VALUES ($1, $2, $3, $4, 'EXECUTED')
            ON CONFLICT (rule_name, linked_entity_type, linked_entity_id, period_key) DO NOTHING
        `, [ruleName, entityType, entityId, periodKey]);
        return (rowCount || 0) > 0;
    } else {
        const { rowCount } = await pool.query(`
            INSERT INTO automation_logs (rule_name, linked_entity_type, linked_entity_id, period_key, action_taken)
            VALUES ($1, $2, $3, $4, 'EXECUTED')
            ON CONFLICT (rule_name, linked_entity_type, linked_entity_id, period_key) DO NOTHING
        `, [ruleName, entityType, entityId, periodKey]);
        return (rowCount || 0) > 0;
    }
}

// ═══════════════════════════════════════════════════════
// RULE 1: COMPENSATION ANOMALY EVALUATIONS (NEEDS_REVIEW)
// ═══════════════════════════════════════════════════════
export async function evaluateCompensationAutomations(client: PoolClient | null, actor: AppUser) {
    // 1. Fetch unassigned active anomalies natively (Logic strictly handled DB side)
    let anomalies = [];
    if (client) {
        const { rows } = await client.query(`
            SELECT c.id FROM policy_commissions c
            LEFT JOIN system_tasks t ON t.linked_entity_id = c.id::text AND t.linked_entity_type = 'POLICY_COMMISSION'
            WHERE c.comp_status = 'NEEDS_REVIEW' AND t.id IS NULL
        `);
        anomalies = rows;
    } else {
        const { rows } = await pool.query(`
            SELECT c.id FROM policy_commissions c
            LEFT JOIN system_tasks t ON t.linked_entity_id = c.id::text AND t.linked_entity_type = 'POLICY_COMMISSION'
            WHERE c.comp_status = 'NEEDS_REVIEW' AND t.id IS NULL
        `);
        anomalies = rows;
    }

    if (anomalies.length === 0) return;

    // 2. Least-load Assignment Routing natively utilizing existing throughput arrays
    const workload = client ? await fetchWorkloadMetrics(client) : { recommended_assignee_id: undefined };
    const assignee = workload.recommended_assignee_id || undefined;

    // 3. Trigger Deterministic Workflow natively enforcing limits safely
    for (const anomaly of anomalies) {
        const lock = await acquireAutomationLock(client, 'AUTO_CREATE_COMP_REVIEW', 'POLICY_COMMISSION', anomaly.id, 'LIFECYCLE');
        if (lock) {
            await createTaskService(actor, {
                task_type: 'COMP_REVIEW',
                title: 'Resolve Anomaly Check',
                description: 'Automated NEEDS_REVIEW constraint detected natively.',
                priority: 'HIGH',
                linked_entity_type: 'POLICY_COMMISSION',
                linked_entity_id: anomaly.id,
                assigned_to_user_id: assignee
            });
        }
    }
}

// ═══════════════════════════════════════════════════════
// RULE 2: PACING SIGNAL INTERVENTIONS
// ═══════════════════════════════════════════════════════
export async function evaluatePacingAutomations(client: PoolClient | null, actor: AppUser, agentPacing: any[]) {
    // Current period ensures one alert per month organically
    const d = new Date();
    const periodKey = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;

    for (const agent of agentPacing) {
        if (agent.active_signal === 'CRITICAL_UNDER' || agent.active_signal === 'WEAK_MARGIN') {
            const ruleName = agent.active_signal === 'CRITICAL_UNDER' ? 'AUTO_PACE_INTERVENTION' : 'AUTO_MARGIN_REVIEW';
            const taskType = agent.active_signal === 'CRITICAL_UNDER' ? 'PACING_INTERVENTION' : 'MARGIN_REVIEW';

            const lock = await acquireAutomationLock(client, ruleName, 'USER', agent.agent_id, periodKey);
            if (lock) {
                await createTaskService(actor, {
                    task_type: taskType as any,
                    title: `Intervention Rule: ${agent.agent_name}`,
                    description: `Automated ${agent.active_signal} workflow generated inherently.`,
                    priority: agent.active_signal === 'CRITICAL_UNDER' ? 'CRITICAL' : 'HIGH',
                    linked_entity_type: 'USER',
                    linked_entity_id: agent.agent_id
                });
            }
        }
    }
}

// ═══════════════════════════════════════════════════════
// RULE 3: STALE SLA ESCALATIONS
// ═══════════════════════════════════════════════════════
export async function evaluateStaleTaskEscalations(client: PoolClient | null, actor: AppUser) {
    // A daily safety key restricts JIT overfiring smoothly natively (YYYY-MM-DD)
    const today = new Date().toISOString().split('T')[0];

    let staleTasks = [];
    if (client) {
        // Fetch specific tasks violating timelines strictly tracking rules (Unassigned > 24H OR In_Progress > Due)
        const { rows } = await client.query(`
            SELECT id, title, assigned_to_user_id FROM system_tasks 
            WHERE status IN ('OPEN', 'IN_PROGRESS') 
              AND (created_at < NOW() - INTERVAL '24 hours' OR due_at < NOW())
        `);
        staleTasks = rows;
    } else {
        const { rows } = await pool.query(`
            SELECT id, title, assigned_to_user_id FROM system_tasks 
            WHERE status IN ('OPEN', 'IN_PROGRESS') 
              AND (created_at < NOW() - INTERVAL '24 hours' OR due_at < NOW())
        `);
        staleTasks = rows;
    }

    for (const task of staleTasks) {
        // If it was already escalated TODAY, ignore it
        const lock = await acquireAutomationLock(client, 'AUTO_ESCALATE_STALE', 'TASK', task.id, today);
        if (lock) {
            // Trigger raw external delivery notifications intrinsically alerting Ops seamlessly
            await dispatchNotification(client, {
                user_id: task.assigned_to_user_id || actor.id, // Fall back to caller if unassigned bounds safely
                category: 'OPERATIONAL',
                signal: 'STALE_TASK_ESCALATION',
                title: 'Stale Task Escalation Detected',
                message: `Task [${task.title}] has explicitly crossed SLA Operational limits natively.`,
                link_target: `/admin/tasks/${task.id}`,
                idempotency_key: `escalate-${task.id}-${today}`
            });
        }
    }
}

// ═══════════════════════════════════════════════════════
// LEGACY / GENERIC EVENT HOOK
// Resolving backward compatibility with 'event.service.ts' definitions
// ═══════════════════════════════════════════════════════
export async function handleSystemEvent(dto: any) {
    // V1 Automated workflows bypass generic eventing strictly utilizing JIT functions above.
    return;
}
