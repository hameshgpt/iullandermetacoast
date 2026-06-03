import { z } from 'zod';
import { dateRangeQuerySchema } from './shared';

export const dashboardQuerySchema = dateRangeQuerySchema.extend({
  targetUserId: z.string().uuid().optional(), // For Manager/Admin inspecting specific Agents
  carrierId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional()
});

export type DashboardQueryFilters = z.infer<typeof dashboardQuerySchema>;

export type KpiSummaryDto = {
  leads_count: number;
  written_deal_count: number;
  written_premium: number;
  placed_deal_count: number;
  placed_premium: number; 
  paid_commission: number;
  post_dated_premium: number;
  chargeback_count: number;
  total_agent_commission: number; // The brand new exact field representing purely exact math
  estimated_pipeline_commission?: number;
  total_agency_gross_commission?: number;
  total_agency_override?: number;
  profit_margin_pct?: number;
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
  pending_ops_verification: number;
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
  top_profit_drivers?: {
    agent_id: string;
    agent_name: string;
    total_premium: number;
    agent_commission: number;
    net_override: number;
  }[];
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
  anomaly_metrics?: {
    queue_health: {
      active_needs_review: number;
      resolved_last_7_days: number;
      oldest_pending_date: string | null;
      avg_resolution_hours: number | null;
    };
    failure_breakdown: {
      reason: string;
      carrier_name: string;
      crm_product_type: string;
      count: number;
      pct: number;
    }[];
    margin_anomalies: {
      zero_gross: number;
      zero_agent_comm: number;
      negative_spread: number;
    };
    recent_resolutions: {
      policy_id: string;
      agent_name: string;
      carrier_name: string;
      previous_reason: string;
      resolved_by: string;
      resolved_at: string;
    }[];
  };
  alerts?: {
      type: 'CRITICAL' | 'WARNING' | 'INFO';
      message: string;
      count?: number;
      link_target: string;
  }[];
  active_organization_id?: string;
  active_organization_name?: string;
  is_global_view?: boolean;
  marketing_snapshot?: {
    total_spend: number;
    qualified_calls: number;
    sold_deals: number;
    cost_per_deal: number;
    cost_per_qualified_call: number;
    latest_spend_date: string | null;
    is_stale: boolean;
  };
  commission_snapshot?: {
    pending_count: number;
    pending_amount: number;
    paid_count: number;
    paid_amount: number;
    chargeback_count: number;
    chargeback_amount: number;
    needs_review: number;
    held_count: number;
    held_amount: number;
  };
  recent_activity?: {
    type: string;
    description: string;
    timestamp: string;
  }[];
  payroll_snapshot?: {
    eligible_count: number;
    eligible_amount: number;
    held_count: number;
    held_amount: number;
    draft_batch_count: number;
    paid_lifetime: number;
    paid_mtd: number;
    paid_wtd: number;
    last_payment_date: string | null;
  };
};

export type DashboardResponseDto = {
  kpi_summary: KpiSummaryDto;
  queue_summary: QueueSummaryDto;
  conversion_metrics: ConversionMetricsDto;
  premium_by_carrier: Record<string, number>;
  premium_by_agent: AgentPremiumDto[];
  recent_applications: any[];
  compact_attribution?: {
    top_campaign: { name: string; premium: number } | null;
    top_carrier: { name: string; premium: number } | null;
    best_combo: { campaign: string; carrier: string; premium: number } | null;
  };
  performance_rankings?: AgentPerformanceScoreDto[];
  persistency?: PersistencyMetricsDto;
  admin_metrics?: AdminMetricsDto;
};
