import { PoolClient } from 'pg';
import { PacingQueryFilters, PerformanceIntelligenceDto, PacingAgentDto, PacingTeamDto, AtRiskDto } from '../validators/pacing';
import { buildEligibleAgentClause } from './common.sql';
import { dispatchRoleNotification } from '../services/notifications.service';

function getPacingBaseCondition(filters: PacingQueryFilters, paramArgs: any[]) {
    let pIdx = paramArgs.length + 1;
    let base = `pc.comp_status = 'CALCULATED' AND ${buildEligibleAgentClause('a')} `;

    // Pure institutional business date logic cascade
    const dateCol = `COALESCE(p.effective_date, a.submission_date, pc.created_at)`;

    if (filters.dateFrom) {
        base += `AND ${dateCol} >= $${pIdx++} `;
        paramArgs.push(filters.dateFrom);
    }
    if (filters.dateTo) {
        base += `AND ${dateCol} <= $${pIdx++} `;
        paramArgs.push(filters.dateTo);
    }

    return base;
}

export async function fetchPacingMetrics(client: PoolClient, filters: PacingQueryFilters): Promise<PerformanceIntelligenceDto> {
    const paramArgs: any[] = [];
    const baseCondition = getPacingBaseCondition(filters, paramArgs);

    // 1. Projection Math Fundamentals
    // We assume pacing is evaluating the current date frame bounded by dateFrom/dateTo
    const startObj = filters.dateFrom ? new Date(filters.dateFrom) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endObj = filters.dateTo ? new Date(filters.dateTo) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);
    const nowObj = new Date();

    const totalDays = Math.max(1, Math.ceil((endObj.getTime() - startObj.getTime()) / (1000 * 60 * 60 * 24)));
    
    // Elapsed days: If "now" is before the start, 0 (or 1 minimum for math). If now is after end, then totalDays.
    let elapsedDays = Math.max(1, Math.ceil((nowObj.getTime() - startObj.getTime()) / (1000 * 60 * 60 * 24)));
    if (elapsedDays > totalDays) elapsedDays = totalDays;
    
    const pacingMultiplier = totalDays / elapsedDays;

    // 2. Fetch Agent Specific Output
    const agentQ = `
        SELECT 
            u.id, 
            u.first_name, 
            u.last_name,
            COALESCE(u.monthly_commission_goal, 10000) as goal,
            COALESCE(SUM(p.annual_premium) FILTER (WHERE pc.comp_status = 'CALCULATED'), 0) as premium,
            COALESCE(SUM(pc.agent_commission_amount) FILTER (WHERE pc.comp_status = 'CALCULATED'), 0) as agent_comm,
            COALESCE(SUM(pc.agency_net_override_spread) FILTER (WHERE pc.comp_status = 'CALCULATED'), 0) as net_override,
            COUNT(DISTINCT a.id) FILTER (WHERE pc.comp_status = 'CALCULATED') as deal_count,
            COUNT(DISTINCT pc.id) FILTER (WHERE pc.comp_status = 'NEEDS_REVIEW') as unresolved_comp_issues,
            (SELECT created_at FROM audit_logs WHERE entity_id = u.id AND action_type = 'GOAL_UPDATED' ORDER BY created_at DESC LIMIT 1) as goal_updated_at,
            (
                SELECT ua.first_name || ' ' || ua.last_name 
                FROM audit_logs al 
                JOIN users ua ON al.user_id = ua.id 
                WHERE al.entity_id = u.id AND al.action_type = 'GOAL_UPDATED' 
                ORDER BY al.created_at DESC LIMIT 1
            ) as goal_updated_by
        FROM policy_commissions pc
        JOIN policies p ON pc.policy_id = p.id
        JOIN applications a ON p.application_id = a.id
        JOIN users u ON a.agent_id = u.id
        WHERE ${baseCondition.replace("pc.comp_status = 'CALCULATED' AND ", "pc.comp_status IN ('CALCULATED', 'NEEDS_REVIEW') AND ")}
        GROUP BY u.id, u.first_name, u.last_name, u.monthly_commission_goal
    `;
    const { rows: agents } = await client.query(agentQ, paramArgs);

    const agentPacing: PacingAgentDto[] = [];
    const atRisk: AtRiskDto[] = [];
    const teamStats: PacingTeamDto = {
        current_month_commission: 0,
        current_month_override: 0,
        projected_month_end_commission: 0,
        projected_month_end_override: 0,
        agents_behind_pace: 0,
        agents_above_pace: 0,
        active_needs_review_count: 0
    };

    for (const ag of agents) {
        const comm = parseFloat(ag.agent_comm);
        const override = parseFloat(ag.net_override);
        const goal = parseFloat(ag.goal);
        const premium = parseFloat(ag.premium);
        const unresolvedCompIssues = parseInt(ag.unresolved_comp_issues, 10);

        // Individual Projections
        const projectedFinish = comm * pacingMultiplier;
        const projectedOverride = override * pacingMultiplier;
        const pacePct = goal > 0 ? (projectedFinish / goal) * 100 : 0;

        // Team Increments
        teamStats.current_month_commission += comm;
        teamStats.current_month_override += override;
        teamStats.projected_month_end_commission += projectedFinish;
        teamStats.projected_month_end_override += projectedOverride;
        teamStats.active_needs_review_count += unresolvedCompIssues;

        if (pacePct >= 100) teamStats.agents_above_pace++;
        else if (pacePct > 0 || (ag.deal_count && parseInt(ag.deal_count, 10) > 0)) teamStats.agents_behind_pace++;

        // Evaluate Signal top-down
        let activeSignal: any = 'NOMINAL';
        if (unresolvedCompIssues > 0) {
            activeSignal = 'COMP_REVIEW';
        } else if (pacePct < 50 && elapsedDays > 7 && goal > 0) {
            activeSignal = 'CRITICAL_UNDER';
        } else if (premium > 7500 && override < (premium * 0.04)) {
            activeSignal = 'WEAK_MARGIN';
        } else if (pacePct < 100 && (pacePct > 0 || premium > 0) && goal > 0) {
            activeSignal = 'BEHIND_PACE';
        } else if (pacePct >= 100 && goal > 0) {
            activeSignal = 'STRONG_PERFORMER';
        }

        agentPacing.push({
            agent_id: ag.id,
            agent_name: `${ag.first_name} ${ag.last_name}`,
            current_commission: comm,
            current_override: override,
            monthly_goal: goal,
            pace_percentage: pacePct,
            projected_finish: projectedFinish,
            written_premium: premium,
            deal_count: parseInt(ag.deal_count, 10),
            unresolved_comp_issues: unresolvedCompIssues,
            active_signal: activeSignal,
            goal_updated_at: ag.goal_updated_at,
            goal_updated_by: ag.goal_updated_by
        });

        // Evaluate Idempotent Passive Notifications bounds 
        if (activeSignal === 'CRITICAL_UNDER' || activeSignal === 'WEAK_MARGIN') {
            const periodKey = (filters.dateFrom && filters.dateTo) ? `${filters.dateFrom}-${filters.dateTo}` : 'MTD';
            const idempotencyKey = `PACING_${activeSignal}:${ag.id}:${periodKey}`;
            
            const alertTitle = activeSignal === 'CRITICAL_UNDER' ? 'Agent Critically Under Pace' : 'Weak Margin Detected';
            const msg = activeSignal === 'CRITICAL_UNDER' ? `${ag.first_name} ${ag.last_name} is pacing at ${Math.round(pacePct)}% of target.` 
                : `${ag.first_name} ${ag.last_name} is generating production but netting thin override spreads.`;

            // Fire and forget safely avoiding dashboard request blocks
            dispatchRoleNotification(client, ['ADMIN', 'OPS', 'MANAGER'], {
                category: 'MANAGEMENT',
                signal: activeSignal,
                title: alertTitle,
                message: msg,
                link_target: '/admin/manager-action',
                idempotency_key: idempotencyKey
            }).catch(e => console.error(`Failed caching pacing notification for ${ag.id}:`, e));
        }

        // Current UI components rely on arbitrary flags, preserving backwards compatibility for typical views
        if (activeSignal === 'CRITICAL_UNDER') {
            atRisk.push({
                agent_id: ag.id,
                agent_name: `${ag.first_name} ${ag.last_name}`,
                reason: `Critically behind pace (${Math.round(pacePct)}% of target generated)`,
                severity: 'CRITICAL'
            });
        }
        else if (activeSignal === 'WEAK_MARGIN') {
            atRisk.push({
                agent_id: ag.id,
                agent_name: `${ag.first_name} ${ag.last_name}`,
                reason: `Net Override deficit detected against heavy production mass.`,
                severity: 'WARNING'
            });
        }
    }

    agentPacing.sort((a, b) => b.projected_finish - a.projected_finish);

    return {
        teamStats,
        agentPacing,
        atRisk
    };
}
