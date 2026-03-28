import { z } from 'zod';
import { dateRangeQuerySchema } from './shared';

export const dashboardQuerySchema = dateRangeQuerySchema.extend({
  targetUserId: z.string().uuid().optional(), // For Manager/Admin inspecting specific Agents
  carrierId: z.string().uuid().optional()
});

export type DashboardQueryFilters = z.infer<typeof dashboardQuerySchema>;

export type KpiSummaryDto = {
  written_deal_count: number;
  written_premium: number;
  placed_deal_count: number;
  placed_premium: number; 
  paid_commission: number;
  post_dated_premium: number;
  estimated_earnings: number; // Stays for backward compatibility (maps to total_agent_commission)
  total_agent_commission: number; // The brand new exact field representing purely exact math
  total_agency_gross: number;
  total_agency_override: number;
  needs_review_commissions: number;
  policies_in_force: number;
  largest_single_premium: number;
  best_day_premium: number;
  best_week_premium: number;
  best_month_premium: number;
  most_deals_day: number;
  most_deals_week: number;
  most_deals_month: number;
};

export type QueueSummaryDto = {
  post_dated_applications: number;
  underwriting_referrals: number;
  reconciliation_imports: number;
  needs_review_commissions: number;
};

export type ConversionMetricsDto = {
  leads_to_apps_ratio: number;
  apps_to_policies_ratio: number;
};

export type AgentPremiumDto = {
  agent_id: string;
  agent_name: string;
  total: number;
};

export type AgentPerformanceScoreDto = {
    agent_id: string;
    agent_name: string;
    placed_premium: number;
    written_deals: number;
    placed_deals: number;
    conversion_rate: number;
    active_days: number;
    quality_score: number;
};

export type PersistencyMetricsDto = {
    total_placed_policies: number;
    total_placed_premium: number;
    active_policies: number;
    active_premium: number;
    lapsed_cancelled_count: number;
    persistency_rate: number;
    premium_retention: number;
};

export type AdminMetricsDto = {
  roster: {
    active_agents: number;
    inactive_agents: number;
    managers: number;
    recruiters: number;
    ops_users: number;
    new_agents_mtd: number;
    users_list: any[];
  };
  recruiting: {
    total_applicants: number;
    contacted: number;
    qualified: number;
    hired: number;
    awaiting_licensing: number;
    contracted: number;
    active: number;
    total_contacted_plus_beyond: number;
  };
};

export type DashboardResponseDto = {
  kpi_summary: KpiSummaryDto;
  queue_summary: QueueSummaryDto;
  conversion_metrics: ConversionMetricsDto;
  premium_by_carrier: Record<string, number>;
  premium_by_agent: AgentPremiumDto[];
  recent_applications: any[];
  recent_wins?: any[];
  latest_achievements?: any[];
  performance_rankings?: AgentPerformanceScoreDto[];
  persistency?: PersistencyMetricsDto;
  admin_metrics?: AdminMetricsDto;
};
