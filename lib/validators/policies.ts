import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const createPolicySchema = z.object({
  application_id: z.string().uuid(),
  // Note: client_id, agent_id, and carrier_id are forcefully derived from Application_id by Service for consistency, no direct API input mapped per gold-standard
  policy_number: z.string().min(1, 'Policy number required'), // Handled purely plaintext here, encrypted at Service boundary
  effective_date: z.string().optional(),
  status: z.enum(['IN_FORCE', 'CANCELLED', 'LAPSED']).default('IN_FORCE')
});

export const updatePolicySchema = z.object({
  // Policy number is typically immutable once bound to applications unless Admin override, skipping from standard patch
  effective_date: z.string().optional(),
  status: z.enum(['IN_FORCE', 'CANCELLED', 'LAPSED']).optional()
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
  status: string;
  effective_date: string | null;
  created_at: string;
  updated_at: string;
  // encrypted_policy_number deliberately omitted from basic DTO read bounds matching DOB isolation
};
