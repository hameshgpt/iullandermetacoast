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
  clientId: z.string().uuid().optional(),
  agentId: z.string().uuid().optional()
}).refine(data => {
  const hasLead = !!data.leadId;
  const hasClient = !!data.clientId;
  
  if (hasLead && hasClient) return false;
  if (!hasLead && !hasClient) return false;
  
  return true;
}, { message: "List queries must explicitly specify exactly one parent bound (either leadId or clientId, not both)." });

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
