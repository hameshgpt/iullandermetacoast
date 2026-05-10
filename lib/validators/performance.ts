import { z } from 'zod';
import { dateRangeQuerySchema } from './shared';

export const performanceQuerySchema = dateRangeQuerySchema.extend({
  period: z.enum(['today', 'week', 'month', 'custom', 'all_time']).optional(),
  agentId: z.string().uuid().optional(),
  organizationId: z.string().uuid().optional(),
});
export type PerformanceQueryFilters = z.infer<typeof performanceQuerySchema>;

export const leadSourceMetricsSchema = z.object({
  source: z.string(),
  deal_count: z.number(),
  placed_premium: z.number(),
  paid_commissions: z.number(),
  placement_rate: z.number()
});
export type LeadSourceMetricsDTO = z.infer<typeof leadSourceMetricsSchema>;

export const agentPerformanceMetricsSchema = z.object({
  agent_id: z.string().uuid(),
  agent_name: z.string(),
  written_premium: z.number(),
  placed_premium: z.number(),
  paid_commissions: z.number(),
  written_deals: z.number(),
  placed_deals: z.number(),
  avg_premium_per_deal: z.number(),
  placement_rate: z.number(),
  persistency_rate: z.number(),
  composite_score: z.number()
});
export type AgentPerformanceMetricsDTO = z.infer<typeof agentPerformanceMetricsSchema>;

export const recruiterMetricsSchema = z.object({
  recruiter_id: z.string().uuid(),
  recruiter_name: z.string(),
  assigned_count: z.number(),
  contacted_count: z.number(),
  qualified_count: z.number(),
  hired_count: z.number(),
  awaiting_licensing_count: z.number(),
  contracted_count: z.number(),
  contact_rate: z.number(),
  qualification_rate: z.number(),
  hire_rate: z.number(),
  contracted_rate: z.number()
});
export type RecruiterMetricsDTO = z.infer<typeof recruiterMetricsSchema>;

export const performanceDashboardPayloadSchema = z.object({
  lead_sources: z.array(leadSourceMetricsSchema),
  agent_performances: z.array(agentPerformanceMetricsSchema),
  recruiter_performances: z.array(recruiterMetricsSchema)
});
export type PerformanceDashboardPayloadDTO = z.infer<typeof performanceDashboardPayloadSchema>;
