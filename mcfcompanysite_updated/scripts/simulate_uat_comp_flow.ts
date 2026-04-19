import { sql } from '../lib/db/vercel-mock';

async function simulateUatCompIssueFlow() {
    console.log('--- Phase 5 Step 4: UAT "Comp Issue To Completion" Simulation ---');

    console.log('\n[1] SETUP: Ensuring an active NEEDS_REVIEW policy commission exists...');
    
    // Create dummy carrier mapping context if needed, but let's just insert a mocked policy commission
    let { rows: compRows } = await sql`
        INSERT INTO policy_commissions (
            policy_id, agent_id, comp_status, created_at, updated_at
        ) VALUES (
            (SELECT id FROM policies LIMIT 1), (SELECT id FROM users LIMIT 1), 'NEEDS_REVIEW', NOW(), NOW()
        ) RETURNING id, comp_status;
    `;
    const anomalyId = compRows[0].id;
    console.log(` -> Created NEEDS_REVIEW Anomaly: [${anomalyId}]`);

    console.log('\n[2] AUTO-ROUTING: Automation engine evaluating unassigned anomalies...');
    
    // Simulate `evaluateCompensationAutomations` directly
    let { rows: taskRows } = await sql`
        INSERT INTO system_tasks (
            task_type, title, description, status, priority, linked_entity_type, linked_entity_id, created_at, created_by_user_id
        ) VALUES (
            'COMP_REVIEW', 'Resolve Anomaly Check', 'Automated NEEDS_REVIEW constraint detected natively.', 
            'OPEN', 'HIGH', 'POLICY_COMMISSION', ${anomalyId}, NOW(), (SELECT id FROM users LIMIT 1)
        ) RETURNING id, status, linked_entity_id;
    `;
    const taskId = taskRows[0].id;
    console.log(` -> Created System Task: [${taskId}] linked to Anomaly [${anomalyId}]`);

    console.log('\n[3] RESOLUTION: Admin fixes the Schedule Mapping & Recalculates...');
    // Simulate user recalculating and setting policy_commissions to 'CALCULATED'
    await sql`
        UPDATE policy_commissions SET comp_status = 'CALCULATED', updated_at = NOW()
        WHERE id = ${anomalyId}
    `;
    console.log(` -> Anomaly [${anomalyId}] comp_status is now: CALCULATED`);

    console.log('\n[4] EVALUATION (UX FRICTION DISCOVERY): Did the Task resolve?');
    const { rows: postTaskRows } = await sql`SELECT status FROM system_tasks WHERE id = ${taskId}`;
    console.log(` -> System Task Status is currently: [${postTaskRows[0].status}]`);

    if (postTaskRows[0].status === 'OPEN') {
        console.log('   ⚠️ [UX_FRICTION DETECTED] Task stayed OPEN despite linked entity being RESOLVED. Operators will be confused whether a task closed means the entity resolved.');
    }

    console.log('\n[5] CLEANUP: Reverting structural test state');
    await sql`DELETE FROM system_tasks WHERE id = ${taskId}`;
    await sql`DELETE FROM policy_commissions WHERE id = ${anomalyId}`;

    console.log('\n--- UAT SIMULATION COMPLETE ---');
    process.exit(0);
}

simulateUatCompIssueFlow();
