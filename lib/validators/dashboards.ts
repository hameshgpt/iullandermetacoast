import { z } from 'zod';
import { dateRangeQuerySchema } from './shared';

export const dashboardQuerySchema = dateRangeQuerySchema.extend({
  targetUserId: z.string().uuid().optional(), // For Manager/Admin inspecting specific Agents
  carrierId: z.string().uuid().optional()
});

export type DashboardQueryFilters = z.infer<typeof dashboardQuerySchema>;

export type KpiSummaryDto = {
  total_leads: number;
  total_applications: number;
  total_written_premium: number;
  total_placed_premium: number; // In-force
  total_paid_commission: number;
};

export type QueueSummaryDto = {
  pending_leads: number;
  post_dated_applications: number;
  underwriting_referrals: number;
  reconciliation_imports: number;
};

export type DashboardResponseDto = {
  kpi_summary: KpiSummaryDto;
  queue_summary: QueueSummaryDto;
  premium_by_carrier: Record<string, number>;
  premium_by_agent: Record<string, number>;
  recent_production: any[];
};
