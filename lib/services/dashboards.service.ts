import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { DashboardQueryFilters, DashboardResponseDto } from '../validators/dashboards';
import { fetchProductionMetrics, fetchQueueSummary, fetchPremiumByCarrier, fetchPremiumByAgent, fetchRecentApplications } from '../repositories/dashboards.repo';
import { getAgentPerformanceRankings } from './performance.service';
import { getPersistencyMetrics } from './persistency.service';

export async function getDashboardSummaryService(user: AppUser, filters: DashboardQueryFilters): Promise<DashboardResponseDto> {
    return await withDbSessionContext(user, async (client) => {
        let boundedAgentId: string | undefined = undefined;

        if (user.role === 'AGENT') {
            boundedAgentId = user.id; 
        } else if (filters.targetUserId) {
            boundedAgentId = filters.targetUserId; 
        }

        const [prod, queue_summary, premium_by_carrier, recent_applications] = await Promise.all([
             fetchProductionMetrics(client, filters, boundedAgentId),
             fetchQueueSummary(client, boundedAgentId),
             fetchPremiumByCarrier(client, filters, boundedAgentId),
             fetchRecentApplications(client, boundedAgentId)
        ]);
        
        let premium_by_agent: any[] = [];
        let performance_rankings: any[] = [];
        let persistency: any = null;
        let admin_metrics = undefined;
        
        if (user.role !== 'AGENT' && !boundedAgentId) {
             [premium_by_agent, performance_rankings, persistency] = await Promise.all([
                 fetchPremiumByAgent(client, filters),
                 getAgentPerformanceRankings(user, filters.dateFrom ? new Date(filters.dateFrom).getTime() : undefined, filters.dateTo ? new Date(filters.dateTo).getTime() : undefined),
                 getPersistencyMetrics(user)
             ]);
        } else if (boundedAgentId) {
             [premium_by_agent, performance_rankings, persistency] = await Promise.all([
                 fetchPremiumByAgent(client, filters),
                 getAgentPerformanceRankings(user, filters.dateFrom ? new Date(filters.dateFrom).getTime() : undefined, filters.dateTo ? new Date(filters.dateTo).getTime() : undefined),
                 getPersistencyMetrics(user, boundedAgentId)
             ]);
        }

        if (user.role === 'ADMIN' && !boundedAgentId) {
            const usersRes = await client.query(`
                SELECT u.id, u.first_name, u.last_name, u.role, u.status, u.created_at, m.first_name as manager_first, m.last_name as manager_last 
                FROM users u
                LEFT JOIN users m ON u.manager_id = m.id
                ORDER BY u.created_at DESC
            `);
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
            };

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

            admin_metrics = { roster, recruiting };
        }

        const kpi_summary = {
            written_deal_count: prod.written_deal_count,
            written_premium: prod.written_premium,
            placed_deal_count: prod.placed_deal_count,
            placed_premium: prod.placed_premium,
            paid_commission: prod.paid_commission,
            post_dated_premium: prod.post_dated_premium,
            estimated_earnings: prod.estimated_earnings,
            total_agent_commission: prod.total_agent_commission,
            total_agency_gross: prod.total_agency_gross,
            total_agency_override: prod.total_agency_override,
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
             performance_rankings,
             persistency,
             admin_metrics
        };
    });
}
