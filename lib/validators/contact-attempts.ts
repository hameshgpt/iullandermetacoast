import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const createContactAttemptSchema = z.object({
  lead_id: z.string().uuid().optional(),
  client_id: z.string().uuid().optional(),
  method: z.enum(['CALL', 'EMAIL', 'SMS', 'IN_PERSON']),
  direction: z.enum(['OUTBOUND', 'INBOUND']),
  notes: z.string().optional()
}).refine(data => {
  return (data.lead_id && !data.client_id) || (!data.lead_id && data.client_id);
}, { message: "Exactly one parent (lead_id OR client_id) must be specified." });

export const contactAttemptListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  leadId: z.string().uuid().optional(),
  clientId: z.string().uuid().optional()
}).refine(data => data.leadId || data.clientId, { message: "List queries must specify either leadId or clientId filter bounds to maintain scale efficiency." });

export type CreateContactAttemptInput = z.infer<typeof createContactAttemptSchema>;
export type ContactAttemptListFilters = z.infer<typeof contactAttemptListQuerySchema>;

export type ContactAttemptDto = {
  id: string;
  lead_id: string | null;
  client_id: string | null;
  user_id: string;
  method: string;
  direction: string;
  notes: string | null;
  created_at: string;
};
