import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

// Commissions are strictly entirely driven off Policy bindings. They cannot be created manually outside the Service automated hooks. 
// Standard schema maps updating the financial metadata cleanly.
export const updateCommissionSchema = z.object({
  status: z.enum(['PENDING', 'POST_DATED', 'PAID', 'CHARGEBACK', 'PARTIAL']).optional(),
  agent_commission_amount: z.number().nonnegative().optional(),
  paid_commission: z.number().nonnegative().optional(),
  carrier_statement_date: z.string().optional(),
  comp_status: z.enum(['CALCULATED', 'NEEDS_REVIEW', 'OVERRIDDEN', 'ESTIMATED']).optional(),
  review_reason: z.string().nullable().optional(),
  payment_notes: z.string().nullable().optional(),
  commission_source: z.enum(['SOLD_SHEET_IMPORTED', 'MANUAL_FINANCE_OVERRIDE', 'CARRIER_STATEMENT_IMPORTED', 'COMP_ENGINE_CALCULATED']).optional()
});

export const commissionListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  period: z.enum(['DAY', 'WEEK', 'MONTH', 'YEAR', 'ALL_TIME']).optional(),
  status: z.string().optional(),
  compStatus: z.enum(['CALCULATED', 'NEEDS_REVIEW', 'OVERRIDDEN', 'ESTIMATED']).optional(),
  agentId: z.string().uuid().optional(),
  policyId: z.string().uuid().optional(),
  previousCarrier: z.string().optional(),
  campaign: z.string().optional()
});

export type UpdateCommissionInput = z.infer<typeof updateCommissionSchema>;
export type CommissionListFilters = z.infer<typeof commissionListQuerySchema>;

export type CommissionDto = {
  id: string;
  policy_id: string;
  agent_id: string;
  commission_status: string;
  paid_commission: number | string | null;
  carrier_statement_date: string | null;
  
  // agency_comp_percent = top agency comp percent from matched top schedule row
  agency_comp_percent?: number | string | null;
  // matched_agency_schedule_id = lineage pointer for agency-top schedule row
  matched_agency_schedule_id?: string | null;
  // matched_agent_schedule_id = optional lineage pointer only; may be null when agent payout is fully determined by internal payout-class logic
  matched_agent_schedule_id?: string | null;
  // agency_gross_commission = annual premium × top agency comp percent
  agency_gross_commission?: number | string | null;
  
  // agent_payout_class = authoritative classification for agent-side payout logic (STANDARD, GRADED, GI, UNKNOWN)
  agent_payout_class?: string | null;
  // agent_commission_percent = internal payout percent derived from payout class
  agent_commission_percent?: number | string | null;
  // agent_advance_months = fixed 9-month payout factor for internal agent compensation logic
  agent_advance_months?: number | null;
  // agent_commission_amount = final internal agent payout amount
  agent_commission_amount?: number | string | null;
  // agency_net_override_spread = agency gross minus internal agent payout
  agency_net_override_spread?: number | string | null;
  calculated_at?: string | null;
  calculation_version?: number | null;
  
  // joined from policies table dynamically for UI views
  policy_status?: string | null;
  policy_number?: string | null;
  client_first_name?: string | null;
  client_last_name?: string | null;
  agent_first_name?: string | null;
  agent_last_name?: string | null;
  previous_carrier?: string | null;
  utm_campaign?: string | null;

  created_at: string;
  updated_at: string;
  commission_source?: string | null;
};

// Strips sensitive compensation elements purely server-side
export function scrubCommissionForAgent(commission: CommissionDto): Partial<CommissionDto> {
  const {
    agency_comp_percent,
    matched_agency_schedule_id,
    matched_agent_schedule_id,
    agency_gross_commission,
    agency_net_override_spread,
    utm_campaign,
    ...agentSafeFields
  } = commission;

  return agentSafeFields;
}
