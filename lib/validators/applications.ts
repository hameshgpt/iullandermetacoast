import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

const emptyToNull = (val: any) => val === '' ? null : val;

export const baseApplicationSchema = z.object({
  client_id: z.string().uuid(),
  carrier_id: z.string().uuid(),
  product_type: z.enum(['IUL', 'TERM', 'WHOLE_LIFE', 'FINAL_EXPENSE', 'ANNUITY', 'GUARANTEED_ISSUE']),
  monthly_premium: z.number().positive(),
  face_amount: z.number().positive().optional(),
  term_years: z.number().int().optional(),
  product_variant: z.enum(['STANDARD', 'GRADED', 'GUARANTEED_ISSUE']).optional(),
  payment_timing: z.enum(['PAID_TODAY', 'POST_DATED']),
  scheduled_draft_date: z.preprocess(emptyToNull, z.string().nullable().optional()),
  submission_date: z.preprocess(emptyToNull, z.string().nullable().optional()),
  state_written: z.preprocess(emptyToNull, z.string().length(2).nullable().optional()),
  referred_to_underwriting: z.boolean().optional().default(false),
  previous_carrier_raw: z.preprocess(emptyToNull, z.string().nullable().optional()),
  previous_carrier_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  existing_policy_number: z.preprocess(emptyToNull, z.string().nullable().optional()),
  existing_face_amount: z.number().positive().optional(),
  existing_monthly_premium: z.number().positive().optional(),

  lead_source_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  
  requested_agent_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional())
});

export const createApplicationSchema = baseApplicationSchema.superRefine((data, ctx) => {
  if (data.payment_timing === 'POST_DATED' && !data.scheduled_draft_date) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'scheduled_draft_date is strictly required for post-dated payments.' });
  }
  if (data.payment_timing === 'PAID_TODAY' && data.scheduled_draft_date) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'PAID_TODAY applications must strictly clear scheduled_draft_date.' });
  }
  if (data.product_type !== 'TERM' && data.term_years !== undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'term_years must be null/omitted for non-TERM products.' });
  }
  if (!['FINAL_EXPENSE', 'WHOLE_LIFE', 'GUARANTEED_ISSUE'].includes(data.product_type) && data.product_variant !== undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'product_variant must be null/omitted for this product type.' });
  }
});

export const updateApplicationSchema = z.object({
  status: z.enum(['DRAFT', 'SUBMITTED', 'PENDING_REQUIREMENTS', 'APPROVED', 'DECLINED', 'NOT_TAKEN']).optional(),
  referred_to_underwriting: z.boolean().optional()
});

export const applicationListFiltersSchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  agentId: z.string().uuid().optional(),
  product_type: z.string().optional(),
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
  
  term_years: number | null;
  product_variant: string | null;
  previous_carrier_raw: string | null;
  previous_carrier_id: string | null;
  existing_policy_number: string | null;
  existing_face_amount: string | number | null;
  existing_monthly_premium: string | number | null;
  existing_annual_premium: string | number | null;
  
  created_at: string;
  updated_at: string;
};
