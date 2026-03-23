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
  }).optional()
});

export type CreateUnifiedDealInput = z.infer<typeof createUnifiedDealSchema>;
