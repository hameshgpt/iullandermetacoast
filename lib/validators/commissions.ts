import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

// Commissions are strictly entirely driven off Policy bindings. They cannot be created manually outside the Service automated hooks. 
// Standard schema maps updating the financial metadata cleanly.
export const updateCommissionSchema = z.object({
  status: z.enum(['PENDING', 'PAID', 'CHARGEBACK', 'PARTIAL']).optional(),
  expected_commission: z.number().nonnegative().optional(),
  paid_commission: z.number().nonnegative().optional(),
  carrier_statement_date: z.string().optional()
});

export const commissionListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  compStatus: z.enum(['CALCULATED', 'NEEDS_REVIEW', 'OVERRIDDEN']).optional(),
  agentId: z.string().uuid().optional(),
  policyId: z.string().uuid().optional()
});

export type UpdateCommissionInput = z.infer<typeof updateCommissionSchema>;
export type CommissionListFilters = z.infer<typeof commissionListQuerySchema>;

export type CommissionDto = {
  id: string;
  policy_id: string;
  agent_id: string;
  commission_status: string;
  estimated_commission: number | string | null;
  paid_commission: number | string | null;
  carrier_statement_date: string | null;
  
  // New engine fields
  agency_comp_percent?: number | string | null;
  matched_schedule_id?: string | null;
  agency_gross_commission?: number | string | null;
  agent_commission_percent?: number | string | null;
  agent_advance_months?: number | null;
  agent_commission_amount?: number | string | null;
  agency_net_override_spread?: number | string | null;
  calculated_at?: string | null;
  calculation_version?: number | null;
  
  created_at: string;
  updated_at: string;
};

// Strips sensitive compensation elements purely server-side
export function scrubCommissionForAgent(commission: CommissionDto): Partial<CommissionDto> {
    const { 
        agency_comp_percent, 
        matched_schedule_id, 
        agency_gross_commission, 
        agency_net_override_spread, 
        ...agentSafeFields 
    } = commission;
    return agentSafeFields;
}
