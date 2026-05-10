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

// ═══════════════════════════════════════════════════════
// PHASE 20 DYNAMIC AUTOMATION ENGINE
// ═══════════════════════════════════════════════════════

export interface DynamicTriggerPayload {
    trigger_type: string;
    entity_type: string;
    entity_id: string;
    organization_id: string;
    actor_id: string;
    current_state: any;
    previous_state?: any;
}

/**
 * Triggers the dynamic automation engine natively.
 * Executed AFTER the main business transaction commits to ensure fault tolerance.
 * Fails safely without bubbling up to the caller.
 */
export async function evaluateAndExecuteTrigger(payload: DynamicTriggerPayload, injectedClient?: PoolClient) {
    const client = injectedClient || pool;
    try {
        // 1. Fetch active rules for this trigger and org
        const { rows: rules } = await client.query(`
            SELECT * FROM automation_rules
            WHERE trigger_type = $1
              AND is_active = true
              AND (organization_id = $2 OR organization_id IS NULL)
            ORDER BY priority ASC
        `, [payload.trigger_type, payload.organization_id]);

        if (rules.length === 0) return;

        for (const rule of rules) {
            try {
                const isMatch = evaluateConditions(rule.conditions, payload.current_state, payload.previous_state);
                if (isMatch) {
                    // Smart Dedupe Key Construction
                    let dedupeKey = `RULE_${rule.id}_${payload.entity_type}_${payload.entity_id}`;
                    if (payload.trigger_type.includes('STATUS_CHANGED')) {
                        dedupeKey += `_STATUS_${payload.current_state.status}`;
                    } else if (payload.trigger_type === 'TASK_OVERDUE') {
                        dedupeKey += `_DATE_${new Date().toISOString().split('T')[0]}`;
                    }
                    
                    // Explicitly check dedupe to write SKIPPED cleanly if required
                    const { rows: existing } = await client.query(`SELECT id FROM automation_runs WHERE dedupe_key = $1`, [dedupeKey]);
                    if (existing.length > 0) {
                        await client.query(`
                            INSERT INTO automation_runs (automation_rule_id, organization_id, entity_type, entity_id, status, error_message, started_at, finished_at)
                            VALUES ($1, $2, $3, $4, 'SKIPPED', 'Deduped natively', NOW(), NOW())
                        `, [rule.id, payload.organization_id, payload.entity_type, payload.entity_id]);
                        continue;
                    }

                    // Write STARTED for every valid execution attempt before actions execute
                    const { rows: runRows } = await client.query(`
                        INSERT INTO automation_runs (automation_rule_id, organization_id, entity_type, entity_id, status, dedupe_key, started_at)
                        VALUES ($1, $2, $3, $4, 'STARTED', $5, NOW())
                        RETURNING id
                    `, [rule.id, payload.organization_id, payload.entity_type, payload.entity_id, dedupeKey]);
                    
                    const runId = runRows[0].id;

                    try {
                        await executeActions(rule, payload, injectedClient);
                        // Update to COMPLETED
                        await client.query(`
                            UPDATE automation_runs SET status = 'COMPLETED', finished_at = NOW() WHERE id = $1
                        `, [runId]);
                    } catch (actionErr: any) {
                        // Update to FAILED and deliberately CLEAR dedupe_key to allow retries organically
                        await client.query(`
                            UPDATE automation_runs SET status = 'FAILED', error_message = $1, finished_at = NOW(), dedupe_key = NULL WHERE id = $2
                        `, [actionErr.message, runId]);
                    }
                }
            } catch (err: any) {
                console.error(`Automation Engine Error (Rule ${rule.id}):`, err);
            }
        }
    } catch (err) {
        console.error('Fatal Automation Engine Failure:', err);
    }
}

function evaluateConditions(conditions: any[], current: any, previous: any): boolean {
    if (!conditions || !Array.isArray(conditions) || conditions.length === 0) return true;
    
    for (const cond of conditions) {
        const val = current[cond.field];
        switch (cond.operator) {
            case 'EQUALS':
                if (val !== cond.value) return false;
                break;
            case 'NOT_EQUALS':
                if (val === cond.value) return false;
                break;
            case 'CHANGED_TO':
                if (val !== cond.value || previous?.[cond.field] === cond.value) return false;
                break;
            case 'GREATER_THAN':
                if (val <= cond.value) return false;
                break;
            case 'LESS_THAN':
                if (val >= cond.value) return false;
                break;
            default:
                return false; // Safely fail unrecognized operators natively
        }
    }
    return true;
}

async function executeActions(rule: any, context: DynamicTriggerPayload, injectedClient?: PoolClient) {
    const actions = rule.actions;
    if (!actions || !Array.isArray(actions) || actions.length === 0) return;

    for (const action of actions) {
        switch (action.type) {
            case 'CREATE_TASK':
                await executeCreateTask(action.payload, context, rule, injectedClient);
                break;
            case 'LOG_COMMUNICATION_DRAFT':
                const { JobQueueService } = await import('./job-queue.service');
                const idempotencyKey = `AUTO_DRAFT_${rule.id}_${context.entity_type}_${context.entity_id}_${context.trigger_type}`;
                
                await JobQueueService.enqueueUniqueJob('GENERATE_COMMUNICATION_DRAFT', {
                    organizationId: context.organization_id,
                    actorId: context.actor_id,
                    entityType: context.entity_type,
                    entityId: context.entity_id,
                    actionPayload: action.payload
                }, idempotencyKey, { priority: 50 }, injectedClient);
                break;
            case 'SEND_NOTIFICATION':
                const notifySvc = await import('./notifications.service');
                await notifySvc.dispatchNotification(injectedClient || null, {
                    user_id: action.payload.target_user_id || context.actor_id,
                    title: action.payload.title || 'Automated Notification',
                    message: action.payload.message || 'Triggered by workflow rule.',
                    category: 'OPERATIONAL',
                    signal: 'WORKFLOW_AUTOMATION',
                    idempotency_key: `WORKFLOW_NOTIFY_${rule.id}_${context.entity_id}`
                });
                break;
            case 'ESCALATE_TASK':
                if (context.entity_type !== 'TASK') throw new Error('ESCALATE_TASK requires TASK entity natively.');
                const taskSvc = await import('./task.service');
                await taskSvc.updateTaskStatus(context.entity_id, 'ESCALATED', context.actor_id, 'Automated rule escalation', injectedClient);
                break;
            case 'ENROLL_SEQUENCE':
                const seqSvc = await import('./sequence.service');
                await seqSvc.enrollEntity(
                    action.payload.sequence_id,
                    context.entity_type,
                    context.entity_id,
                    context.organization_id,
                    injectedClient
                );
                break;
            default:
                throw new Error(`Unsupported action type: ${action.type}`);
        }
    }
}

async function executeCreateTask(payload: any, context: DynamicTriggerPayload, rule: any, injectedClient?: PoolClient) {
    const { createTask } = await import('./task.service');
    
    await createTask({
        organization_id: context.organization_id,
        created_by_user_id: context.actor_id,
        source: 'WORKFLOW_TRIGGER',
        task_type: payload.task_type || 'FOLLOW_UP',
        priority: payload.priority || 'MEDIUM',
        related_entity_type: context.entity_type,
        related_entity_id: context.entity_id,
        title: payload.title || `Automated Task: ${rule.name}`,
        description: payload.description || `Triggered natively by rule: ${rule.name}`,
        assigned_role_hint: payload.assigned_role_hint || undefined,
        assigned_user_id: payload.assigned_user_id || undefined
    }, context.actor_id, injectedClient);
}

// ═══════════════════════════════════════════════════════
// SCHEDULED AUTOMATION RUNNER (run-pending integration)
// ═══════════════════════════════════════════════════════

export async function evaluateScheduledAutomations(injectedClient?: PoolClient) {
    console.log('Evaluating scheduled Phase 20 automations...');
    const client = injectedClient || pool;
    
    // 1. TASK_OVERDUE
    const { rows: overdueTasks } = await client.query(`
        SELECT t.id, t.organization_id, t.status,
               (SELECT u.id FROM users u WHERE u.organization_id = t.organization_id AND u.membership_role IN ('ORG_OWNER', 'ORG_ADMIN') LIMIT 1) as org_actor
        FROM tasks t
        WHERE t.status IN ('OPEN', 'IN_PROGRESS') AND t.due_at < NOW()
    `);
    
    let examined = 0;
    let fired = 0;
    let skipped = 0;
    let failed = 0;

    let itemIndex = 0;
    for (const task of overdueTasks) {
        itemIndex++;
        examined++;
        if (!task.org_actor) {
            skipped++;
            continue; // Requires valid authoritative system actor
        }
        try {
            if (injectedClient) await injectedClient.query(`SAVEPOINT sched_item_${itemIndex}`);
            await evaluateAndExecuteTrigger({
                trigger_type: 'TASK_OVERDUE',
                entity_type: 'TASK',
                entity_id: task.id,
                organization_id: task.organization_id,
                actor_id: task.org_actor,
                current_state: task
            }, injectedClient);
            fired++;
        } catch (e) {
            console.error('Scheduled TASK_OVERDUE failed natively:', e);
            if (injectedClient) await injectedClient.query(`ROLLBACK TO SAVEPOINT sched_item_${itemIndex}`);
            failed++;
        }
    }

    return { examined, fired, skipped, failed };
}
