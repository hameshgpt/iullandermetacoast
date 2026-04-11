import { z } from 'zod';
import { createClientSchema } from './clients';
import { baseApplicationSchema } from './applications';

export const createUnifiedDealSchema = z.object({
  client: createClientSchema,
  application: baseApplicationSchema.omit({ client_id: true }).superRefine((data, ctx) => {
      if (data.payment_timing === 'POST_DATED' && !data.scheduled_draft_date) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'scheduled_draft_date is strictly required for post-dated payments.' });
      }
      if (data.payment_timing === 'PAID_TODAY' && data.scheduled_draft_date) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'PAID_TODAY applications must strictly clear scheduled_draft_date.' });
      }
  }),
  policy: z.object({
      policy_number: z.string({ required_error: 'Policy Number is strictly required.', invalid_type_error: 'Policy Number is strictly required.' }),
      effective_date: z.string({ required_error: 'A valid Effective Date is strictly required.', invalid_type_error: 'A valid Effective Date is strictly required.' }),
      placed_date: z.string().optional()
  })
}).superRefine((data, ctx) => {
    if (!data.application) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Application/deal details are strictly required.' });
    }
    
    if (!data.policy?.policy_number?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Policy Number is strictly required.', path: ['policy', 'policy_number'] });
    }
    if (!data.policy?.effective_date?.trim() || isNaN(Date.parse(data.policy.effective_date))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'A valid Effective Date is strictly required.', path: ['policy', 'effective_date'] });
    }
    if (!data.application?.existing_carrier_name?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Previous Carrier is strictly required.', path: ['application', 'existing_carrier_name'] });
    }
    if (!data.application?.existing_policy_number?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Previous Policy Number is strictly required.', path: ['application', 'existing_policy_number'] });
    }
});

export type CreateUnifiedDealInput = z.infer<typeof createUnifiedDealSchema>;

export const logSoldPolicySchema = z.object({
    client_id: z.string().uuid(),
    application: baseApplicationSchema.omit({ client_id: true }).superRefine((data, ctx) => {
        if (data.payment_timing === 'POST_DATED' && !data.scheduled_draft_date) {
            ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'scheduled_draft_date is strictly required for post-dated payments.' });
        }
    }),
    policy: z.object({
        policy_number: z.string({ required_error: 'Policy Number is strictly required.', invalid_type_error: 'Policy Number is strictly required.' }),
        effective_date: z.string({ required_error: 'A valid Effective Date is strictly required.', invalid_type_error: 'A valid Effective Date is strictly required.' }),
        placed_date: z.string().optional()
    })
}).superRefine((data, ctx) => {
    if (!data.policy?.policy_number?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Policy Number is strictly required.', path: ['policy', 'policy_number'] });
    }
    if (!data.policy?.effective_date?.trim() || isNaN(Date.parse(data.policy.effective_date))) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'A valid Effective Date is strictly required.', path: ['policy', 'effective_date'] });
    }
    if (!data.application.existing_carrier_name?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Previous Carrier is strictly required.', path: ['application', 'existing_carrier_name'] });
    }
    if (!data.application.existing_policy_number?.trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Previous Policy Number is strictly required.', path: ['application', 'existing_policy_number'] });
    }
});

export type LogSoldPolicyInput = z.infer<typeof logSoldPolicySchema>;
