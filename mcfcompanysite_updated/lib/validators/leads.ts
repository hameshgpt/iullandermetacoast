import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const createLeadSchema = z.object({
  assigned_agent_id: z.string().uuid().optional(),
  source_id: z.string().uuid().optional(),
  first_name: z.string().min(1, 'First name required'),
  last_name: z.string().min(1, 'Last name required'),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address_line_1: z.string().optional(),
  address_line_2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().length(2).optional(),
  zip: z.string().optional(),
  date_of_birth: z.string().optional()
});

export const updateLeadSchema = createLeadSchema.partial().extend({
  status: z.enum(['NEW', 'ATTEMPTING_CONTACT', 'IN_CONVERSATION', 'QUOTED', 'REVIEW_COMPLETED', 'CLOSED']).optional(),
  disposition: z.enum(['NOT_INTERESTED', 'UNQUALIFIED', 'FUTURE_FOLLOWUP', 'APP_SUBMITTED', 'REFERRED', 'CONVERTED_TO_CLIENT']).optional(),
  is_duplicate: z.boolean().optional()
});

export const leadListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  agentId: z.string().uuid().optional()
});

// Service & Controller Input Boundaries
export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type LeadListFilters = z.infer<typeof leadListQuerySchema>;

// Shared Output Definition
export type LeadDto = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  status: string;
  disposition: string | null;
  assigned_agent_id: string | null;
  is_duplicate: boolean;
  created_at: Date | string;
};
