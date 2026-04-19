import { z } from 'zod';
import { dateRangeQuerySchema } from './shared';

export const revenueQuerySchema = dateRangeQuerySchema.extend({
  targetUserId: z.string().uuid().optional(), 
  carrierId: z.string().uuid().optional()
});

export type RevenueQueryFilters = z.infer<typeof revenueQuerySchema>;

export type RevTrendDto = {
  current_month_gross: number;
  current_month_override: number;
  current_month_margin_pct: number;
  prior_month_gross: number;
  prior_month_override: number;
  prior_month_margin_pct: number;
  delta_gross: number;
  delta_override: number;
  delta_margin: number;
};

export type RevKpisDto = {
  total_agency_gross_commission: number;
  total_agent_commission: number;
  total_net_override: number;
  profit_margin_pct: number;
};

export type CarrierRevDto = {
  carrier_id: string;
  carrier_name: string;
  premium: number;
  agency_gross_commission: number;
  net_override: number;
  margin_pct: number;
};

export type ProductRevDto = {
  crm_product_type: string;
  premium: number;
  agent_commission: number;
  net_override: number;
  margin_pct: number;
};

export type AgentRevDto = {
  agent_id: string;
  agent_name: string;
  premium: number;
  agent_commission: number;
  net_override: number;
  margin_pct: number;
};

export type RevenueIntelligenceDto = {
  kpis: RevKpisDto;
  trend: RevTrendDto;
  carriers: CarrierRevDto[];
  products: ProductRevDto[];
  agents: AgentRevDto[];
};
