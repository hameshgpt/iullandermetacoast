import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { DashboardQueryFilters, DashboardResponseDto } from '../validators/dashboards';
import { fetchProductionMetrics, fetchQueueSummary, fetchPremiumByCarrier, fetchPremiumByAgent, fetchRecentApplications, fetchTopProfitDrivers, fetchQueueAnomalyMetrics, fetchCompactAttributionSummary, fetchAdminDashboardExtras } from '../repositories/dashboards.repo';
import { PayrollRepo } from '../repositories/payroll.repo';
import { getAgentPerformanceRankings } from './performance.service';
import { getPersistencyMetrics } from './persistency.service';

export async function getDashboardSummaryService(user: AppUser, filters: DashboardQueryFilters): Promise<DashboardResponseDto> {
    return await withDbSessionContext(user, async (client) => {
        let boundedAgentId: string | undefined = undefined;
        let scopedOrganizationId: string | undefined = undefined;

        // Resolve Scoped Agent
        // ORG_OWNER/ORG_ADMIN/ORG_MANAGER with role=AGENT must NOT be bounded to their own agent ID
        const isOrgLeader = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user.membership_role || '');
        if ((user.role === 'AGENT' && !isOrgLeader) || user.membership_role === 'ORG_AGENT') {
            boundedAgentId = user.id; 
        } else if (filters.targetUserId) {
            boundedAgentId = filters.targetUserId; 
        }

        // Resolve Scoped Organization
        if (user.membership_role === 'ORG_OWNER' || user.membership_role === 'ORG_ADMIN' || user.membership_role === 'ORG_MANAGER') {
            scopedOrganizationId = user.organization_id;
        } else if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            scopedOrganizationId = user.organization_id; // Fallback for legacy managers/agents
        } else if (['ADMIN', 'OPS'].includes(user.role)) {
            if (filters.organizationId) {
                scopedOrganizationId = filters.organizationId;
            }
        }

        const prod = await fetchProductionMetrics(client, filters, boundedAgentId, scopedOrganizationId);
        const queue_summary = await fetchQueueSummary(client, boundedAgentId, scopedOrganizationId);
        const premium_by_carrier = await fetchPremiumByCarrier(client, filters, boundedAgentId, scopedOrganizationId);
        const recent_applications = await fetchRecentApplications(client, boundedAgentId, scopedOrganizationId);
        
        let premium_by_agent: any[] = [];
        let performance_rankings: any[] = [];
        let persistency: any = null;
        let admin_metrics = undefined;
        let compact_attribution = undefined;
        
        if ((user.role !== 'AGENT' || isOrgLeader) && !boundedAgentId) {
             premium_by_agent = await fetchPremiumByAgent(client, filters, scopedOrganizationId);
             performance_rankings = await getAgentPerformanceRankings(user, filters.dateFrom ? new Date(filters.dateFrom).getTime() : undefined, filters.dateTo ? new Date(filters.dateTo).getTime() : undefined);
             persistency = await getPersistencyMetrics(user);
        } else if (boundedAgentId) {
             premium_by_agent = await fetchPremiumByAgent(client, filters, scopedOrganizationId);
             performance_rankings = await getAgentPerformanceRankings(user, filters.dateFrom ? new Date(filters.dateFrom).getTime() : undefined, filters.dateTo ? new Date(filters.dateTo).getTime() : undefined);
             persistency = await getPersistencyMetrics(user, boundedAgentId);
        }

        const isAdminLevel = ['ADMIN', 'OPS'].includes(user.role);
        const isOrgAdmin = ['ORG_OWNER', 'ORG_ADMIN'].includes(user.membership_role || '');
        if ((isAdminLevel || isOrgAdmin) && !boundedAgentId) {
            let adminOrgFilter = '';
            let adminOrgFilterUsers = '';
            let adminOrgParams: any[] = [];
            if (scopedOrganizationId) {
                adminOrgFilter = 'WHERE organization_id = $1';
                adminOrgFilterUsers = 'WHERE u.organization_id = $1';
                adminOrgParams.push(scopedOrganizationId);
            }

            const usersRes = await client.query(`
                SELECT u.id, u.first_name, u.last_name, u.role, u.status, u.created_at, m.first_name as manager_first, m.last_name as manager_last 
                FROM users u
                LEFT JOIN organization_memberships om ON u.id = om.user_id AND om.is_primary = true AND om.is_active = true
                LEFT JOIN users m ON om.reports_to_user_id = m.id
                ${adminOrgFilterUsers}
                ORDER BY u.created_at DESC
            `, adminOrgParams);
            const allUsers = usersRes.rows;
            const now = new Date();
            const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

            const roster = {
                active_agents: allUsers.filter(u => u.role === 'AGENT' && u.status === 'ACTIVE').length,
                inactive_agents: allUsers.filter(u => u.role === 'AGENT' && u.status === 'INACTIVE').length,
                managers: allUsers.filter(u => u.role === 'MANAGER').length,
                recruiters: allUsers.filter(u => u.role === 'RECRUITER').length,
                ops_users: allUsers.filter(u => u.role === 'OPS' || u.role === 'ADMIN').length,
                new_agents_mtd: allUsers.filter(u => u.role === 'AGENT' && new Date(u.created_at) >= firstDayOfMonth).length,
                users_list: allUsers.map(u => ({
                    id: u.id,
                    name: `${u.first_name} ${u.last_name}`,
                    role: u.role,
                    status: u.status,
                    manager_name: u.manager_first ? `${u.manager_first} ${u.manager_last}` : 'None',
                    created_at: u.created_at
                }))
            } as any;
            
            const orgsRes = await client.query(`SELECT count(*) as count FROM organizations`);
            roster.total_agencies = parseInt(orgsRes.rows[0].count, 10);
            
            const stmtsRes = await client.query(`SELECT count(*) as count FROM agency_statements`);
            roster.total_statements = parseInt(stmtsRes.rows[0].count, 10);

            const recruitingRes = await client.query(`SELECT stage, COUNT(*) as count FROM recruiting_candidates GROUP BY stage`);
            let recruitingMap: Record<string, number> = {};
            recruitingRes.rows.forEach(r => { recruitingMap[r.stage] = parseInt(r.count, 10); });
            const sumAll = recruitingRes.rows.reduce((sum, r) => sum + parseInt(r.count, 10), 0);

            let allPastNew = 0;
            recruitingRes.rows.forEach(r => {
                if(r.stage !== 'NEW') allPastNew += parseInt(r.count, 10);
            });

            const recruiting = {
                total_applicants: sumAll,
                contacted: recruitingMap['CONTACTED'] || 0,
                qualified: recruitingMap['QUALIFIED'] || 0,
                hired: recruitingMap['HIRED'] || 0,
                awaiting_licensing: recruitingMap['AWAITING_LICENSING'] || 0,
                contracted: recruitingMap['CONTRACTED'] || 0,
                active: recruitingMap['ACTIVE'] || 0,
                total_contacted_plus_beyond: allPastNew
            };

            const profitDrivers = await fetchTopProfitDrivers(client, filters, scopedOrganizationId);
            const anomaly_metrics = await fetchQueueAnomalyMetrics(client, scopedOrganizationId);
            const extras = await fetchAdminDashboardExtras(client, scopedOrganizationId);
            const payrollSnapshot = await PayrollRepo.getPayrollDashboard();

            // --- Alert Generation Logic ---
            const QUEUE_WARNING_THRESHOLD = 1;
            const QUEUE_CRITICAL_THRESHOLD = 5;
            const RESOLUTION_SLA_HOURS = 48;

            const computed_alerts: any[] = [];

            // 1. Margin Anomalies (Highest Priority - Critical)
            if (anomaly_metrics.margin_anomalies.negative_spread > 0) {
                computed_alerts.push({
                    type: 'CRITICAL',
                    message: `${anomaly_metrics.margin_anomalies.negative_spread} policies have critical negative net override.`,
                    count: anomaly_metrics.margin_anomalies.negative_spread,
                    link_target: '/admin/compensation'
                });
            }
            if (anomaly_metrics.margin_anomalies.zero_gross > 0) {
                computed_alerts.push({
                    type: 'CRITICAL',
                    message: `${anomaly_metrics.margin_anomalies.zero_gross} policies calculated with $0.00 Agency Gross Commission.`,
                    count: anomaly_metrics.margin_anomalies.zero_gross,
                    link_target: '/admin/compensation'
                });
            }
            if (anomaly_metrics.margin_anomalies.zero_agent_comm > 0) {
                computed_alerts.push({
                    type: 'CRITICAL',
                    message: `${anomaly_metrics.margin_anomalies.zero_agent_comm} policies calculated with $0.00 Agent Commission.`,
                    count: anomaly_metrics.margin_anomalies.zero_agent_comm,
                    link_target: '/admin/compensation'
                });
            }

            // 2. Queue Volume Anomalies (Critical supersedes Warning)
            const activeQueue = anomaly_metrics.queue_health.active_needs_review;
            if (activeQueue >= QUEUE_CRITICAL_THRESHOLD) {
                computed_alerts.push({
                    type: 'CRITICAL',
                    message: `${activeQueue} compensation reviews are critically pending resolution.`,
                    count: activeQueue,
                    link_target: '/admin/compensation?tab=queue'
                });
            } else if (activeQueue >= QUEUE_WARNING_THRESHOLD) {
                computed_alerts.push({
                    type: 'WARNING',
                    message: `${activeQueue} compensation reviews are pending.`,
                    count: activeQueue,
                    link_target: '/admin/compensation?tab=queue'
                });
            }

            // 3. Queue SLA Anomalies
            if (anomaly_metrics.queue_health.avg_resolution_hours !== null && anomaly_metrics.queue_health.avg_resolution_hours > RESOLUTION_SLA_HOURS) {
                computed_alerts.push({
                    type: 'WARNING',
                    message: `Average compensation resolution time (${anomaly_metrics.queue_health.avg_resolution_hours.toFixed(1)} hrs) exceeds the ${RESOLUTION_SLA_HOURS}-hour SLA.`,
                    link_target: '/admin/compensation?tab=queue'
                });
            }

            // 4. Priority Derivation
            const severityOrder = { CRITICAL: 0, WARNING: 1, INFO: 2 };
            computed_alerts.sort((a, b) => severityOrder[a.type as keyof typeof severityOrder] - severityOrder[b.type as keyof typeof severityOrder]);

            let active_organization_name: string | undefined = undefined;
            if (scopedOrganizationId) {
                const orgNameRes = await client.query(`SELECT name FROM organizations WHERE id = $1 LIMIT 1`, [scopedOrganizationId]);
                if (orgNameRes.rows.length > 0) {
                    active_organization_name = orgNameRes.rows[0].name;
                }
            }

            admin_metrics = { 
                roster, 
                recruiting, 
                top_profit_drivers: profitDrivers, 
                anomaly_metrics,
                alerts: computed_alerts,
                active_organization_id: scopedOrganizationId,
                active_organization_name,
                is_global_view: !scopedOrganizationId,
                marketing_snapshot: extras.marketing_snapshot,
                commission_snapshot: extras.commission_snapshot,
                recent_activity: extras.recent_activity,
                payroll_snapshot: {
                    eligible_count: payrollSnapshot.eligible.all.count,
                    eligible_amount: payrollSnapshot.eligible.all.amount,
                    held_count: payrollSnapshot.held.count,
                    held_amount: payrollSnapshot.held.amount,
                    draft_batch_count: payrollSnapshot.draft_batch.agents.length,
                    paid_lifetime: payrollSnapshot.paid.lifetime,
                    paid_mtd: payrollSnapshot.paid.mtd,
                    paid_wtd: payrollSnapshot.paid.wtd,
                    last_payment_date: payrollSnapshot.paid_by_agent.length > 0 ? payrollSnapshot.paid_by_agent[0].last_payment_date : null
                }
            };
            
            compact_attribution = await fetchCompactAttributionSummary(client, scopedOrganizationId);
        }

        const kpi_summary = {
            leads_count: prod.leads_count,
            written_deal_count: prod.written_deal_count,
            written_premium: prod.written_premium,
            placed_deal_count: prod.placed_deal_count,
            placed_premium: prod.placed_premium,
            paid_commission: prod.paid_commission,
            chargeback_count: prod.chargeback_count,
            post_dated_premium: prod.post_dated_premium,
            total_agent_commission: prod.total_agent_commission,
            total_agency_gross_commission: (user.role === 'AGENT' && !isOrgLeader) ? undefined : prod.total_agency_gross_commission,
            total_agency_override: (user.role === 'AGENT' && !isOrgLeader) ? undefined : prod.total_agency_override,
            profit_margin_pct: (user.role === 'AGENT' && !isOrgLeader) ? undefined : prod.profit_margin_pct,
            needs_review_commissions: queue_summary.needs_review_commissions,
            policies_in_force: prod.policies_in_force,
            largest_single_premium: prod.largest_single_premium,
            best_day_premium: prod.best_day_premium,
            best_week_premium: prod.best_week_premium,
            best_month_premium: prod.best_month_premium,
            most_deals_day: prod.most_deals_day,
            most_deals_week: prod.most_deals_week,
            most_deals_month: prod.most_deals_month
        };

        const conversion_metrics = {
            leads_to_apps_ratio: prod.leads_count > 0 ? (prod.written_deal_count / prod.leads_count) * 100 : 0,
            apps_to_policies_ratio: prod.written_deal_count > 0 ? (prod.placed_deal_count / prod.written_deal_count) * 100 : 0
        };

        return {
             kpi_summary,
             queue_summary,
             conversion_metrics,
             premium_by_carrier,
             premium_by_agent,
             recent_applications,
             compact_attribution,
             performance_rankings,
             persistency,
             admin_metrics
        };
    });
}
