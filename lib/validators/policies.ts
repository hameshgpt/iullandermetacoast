import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const createPolicySchema = z.object({
  application_id: z.string().uuid(),
  policy_number: z.string().min(1, 'Policy number required'),
  carrier_id: z.string().uuid('Carrier ID is required'),
  effective_date: z.string().optional(),
  placed_date: z.string().optional(),
  issued_product_variant: z.string().min(1, 'Issued product variant/class is strictly required for compensation math.'),
  status: z.enum(['IN_FORCE', 'CANCELLED', 'LAPSED', 'DECLINED', 'CHARGEBACK', 'PENDING', 'PENDING_OPS_VERIFICATION', 'SUBMITTED_TO_CARRIER']).default('IN_FORCE')
}).superRefine((data, ctx) => {
    if (data.effective_date && (data.effective_date.trim() === '' || isNaN(Date.parse(data.effective_date)))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Provided effective date is unparseable or empty.', path: ['effective_date'] });
    }
});

export const updatePolicySchema = z.object({
  effective_date: z.string().optional(),
  carrier_id: z.string().uuid().optional(),
  placed_date: z.string().optional(),
  status: z.enum(['IN_FORCE', 'CANCELLED', 'LAPSED', 'DECLINED', 'CHARGEBACK', 'PENDING', 'PENDING_OPS_VERIFICATION', 'SUBMITTED_TO_CARRIER']).optional(),
  annual_premium: z.number().nonnegative().optional(),
  issued_product_variant: z.string().min(1, 'Issued product variant cannot be blank').optional(),
  force_recalc: z.boolean().optional(),
  recalc_reason: z.string().optional(),
}).superRefine((data, ctx) => {
    if (data.effective_date && (data.effective_date.trim() === '' || isNaN(Date.parse(data.effective_date)))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Provided effective date is unparseable or empty.', path: ['effective_date'] });
    }
});

export const policyListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  agentId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional(),
  applicationId: z.string().uuid().optional()
});

export type CreatePolicyInput = z.infer<typeof createPolicySchema>;
export type UpdatePolicyInput = z.infer<typeof updatePolicySchema>;
export type PolicyListFilters = z.infer<typeof policyListQuerySchema>;

export type PolicyDto = {
  id: string;
  application_id: string;
  client_id: string;
  agent_id: string;
  carrier_id: string;
  product_type: string;
  face_amount: string | number;
  monthly_premium: string | number;
  annual_premium: string | number;
  issued_product_variant: string | null;
  status: string;
  effective_date: string | null;
  placed_date: string | null;
  created_at: string;
  updated_at: string;
};
