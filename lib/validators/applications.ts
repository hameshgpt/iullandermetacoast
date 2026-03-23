import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const baseApplicationSchema = z.object({
  client_id: z.string().uuid(),
  carrier_id: z.string().uuid(),
  product_type: z.enum(['IUL', 'TERM', 'WHOLE_LIFE', 'FINAL_EXPENSE', 'ANNUITY']),
  monthly_premium: z.number().positive(),
  face_amount: z.number().positive().optional(),
  payment_timing: z.enum(['PAID_TODAY', 'POST_DATED']),
  scheduled_draft_date: z.string().optional(),
  submission_date: z.string().optional(),
  state_written: z.string().length(2).optional(),
  referred_to_underwriting: z.boolean().optional().default(false),
  
  existing_carrier_name: z.string().optional(),
  existing_face_amount: z.number().positive().optional(),
  existing_monthly_premium: z.number().positive().optional(),

  lead_source_id: z.string().uuid().optional()
});

export const createApplicationSchema = baseApplicationSchema.superRefine((data, ctx) => {
  if (data.payment_timing === 'POST_DATED' && !data.scheduled_draft_date) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'scheduled_draft_date is strictly required for post-dated payments.' });
  }
  if (data.payment_timing === 'PAID_TODAY' && data.scheduled_draft_date) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'PAID_TODAY applications must strictly clear scheduled_draft_date.' });
  }
});

export const updateApplicationSchema = baseApplicationSchema.partial().extend({
  status: z.enum(['DRAFT', 'SUBMITTED', 'PENDING_REQUIREMENTS', 'APPROVED', 'DECLINED', 'NOT_TAKEN']).optional()
});

export const applicationListFiltersSchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  agentId: z.string().uuid().optional(),
  queue: z.enum(['underwriting', 'postdated']).optional()
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
export type ApplicationListFilters = z.infer<typeof applicationListFiltersSchema>;

export type ApplicationDto = {
  id: string;
  client_id: string;
  agent_id: string;
  carrier_id: string;
  product_type: string;
  status: string;
  face_amount: string | number;
  monthly_premium: string | number;
  annual_premium: string | number;
  payment_timing: string;
  scheduled_draft_date: string | null;
  submission_date: string | null;
  state_written: string | null;
  referred_to_underwriting: boolean;
  referred_to_underwriting_at: string | null;
  
  existing_carrier_name: string | null;
  existing_face_amount: string | number | null;
  existing_monthly_premium: string | number | null;
  existing_annual_premium: string | number | null;
  
  created_at: string;
  updated_at: string;
};
