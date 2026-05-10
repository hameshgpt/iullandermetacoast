import { z } from 'zod';
import { dateRangeQuerySchema } from './shared';

export const LEADERBOARD_MODES = ['written', 'placed', 'paidCommission', 'commission', 'override', 'all'] as const;

export const leaderboardQuerySchema = dateRangeQuerySchema.extend({
  mode: z.enum(LEADERBOARD_MODES).default('written'),
  period: z.enum(['today', 'week', 'month', 'year', 'custom']).default('month'),
  limit: z.coerce.number().min(1).max(100).optional().default(100),
  organizationId: z.string().uuid().optional()
});

export type LeaderboardQueryFilters = z.infer<typeof leaderboardQuerySchema>;

// Generic internal structure merged deterministically inside Node layer
export type RawAgentMetricDto = {
  agent_id: string;
  metric_value: number;
  deal_count: number;
};

export type LeaderboardRankDto = {
  rank: number;
  agent_id: string;
  agent_name: string; // resolved via metadata separation
  total_written_premium: number;
  total_placed_premium: number;
  total_paid_commission: number;
  total_commission: number;
  total_override: number;
  deal_count?: number;
  cpa?: number;
  spend_attributed?: number;
  sold_deals_attributed?: number;
  cpa_valid_tiebreaker?: boolean;
};

export type LeaderboardResponseDto = {
  mode: string;
  period: string;
  filters_applied: { dateFrom?: string; dateTo?: string };
  rankings: LeaderboardRankDto[];
};
