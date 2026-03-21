import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

// Commissions are strictly entirely driven off Policy bindings. They cannot be created manually outside the Service automated hooks. 
// Standard schema maps updating the financial metadata cleanly.
export const updateCommissionSchema = z.object({
  status: z.enum(['EXPECTED', 'PAID', 'CHARGEBACK']).optional(),
  expected_commission: z.number().nonnegative().optional(),
  paid_commission: z.number().nonnegative().optional(),
  carrier_statement_date: z.string().optional()
});

export const commissionListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  agentId: z.string().uuid().optional(),
  policyId: z.string().uuid().optional()
});

export type UpdateCommissionInput = z.infer<typeof updateCommissionSchema>;
export type CommissionListFilters = z.infer<typeof commissionListQuerySchema>;

export type CommissionDto = {
  id: string;
  policy_id: string;
  agent_id: string;
  status: string;
  expected_commission: number | string | null;
  paid_commission: number | string | null;
  carrier_statement_date: string | null;
  created_at: string;
  updated_at: string;
};
