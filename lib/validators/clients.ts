import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

const emptyToNull = (val: any) => val === '' ? null : val;

export const createClientSchema = z.object({
  source_lead_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  assigned_agent_id: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  first_name: z.string().min(1, 'First name required'),
  last_name: z.string().min(1, 'Last name required'),
  phone: z.preprocess(emptyToNull, z.string().nullable().optional()),
  email: z.preprocess(emptyToNull, z.string().email().nullable().optional()),
  address_line_1: z.preprocess(emptyToNull, z.string().nullable().optional()),
  address_line_2: z.preprocess(emptyToNull, z.string().nullable().optional()),
  city: z.preprocess(emptyToNull, z.string().nullable().optional()),
  state: z.preprocess(emptyToNull, z.string().length(2).nullable().optional()),
  zip: z.preprocess(emptyToNull, z.string().nullable().optional()),
  date_of_birth: z.preprocess(emptyToNull, z.string().nullable().optional()) // Plaintext input, encrypted by service
});

export const updateClientSchema = createClientSchema.partial().extend({
  status: z.enum(['ACTIVE', 'INACTIVE', 'DECEASED']).optional()
});

export const clientListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.preprocess(emptyToNull, z.string().nullable().optional()),
  agentId: z.preprocess(emptyToNull, z.string().uuid().nullable().optional()),
  search: z.preprocess(emptyToNull, z.string().nullable().optional()),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;
export type UpdateClientInput = z.infer<typeof updateClientSchema>;
export type ClientListFilters = z.infer<typeof clientListQuerySchema>;

export type ClientDto = {
  id: string;
  source_lead_id: string | null;
  assigned_agent_id: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  phone_normalized?: string | null;
  email: string | null;
  status: string;
  state?: string | null;
  city?: string | null;
  zip?: string | null;
  address_line_1?: string | null;
  address_line_2?: string | null;
  encrypted_dob?: string | null;
  created_at: string;
  updated_at: string;
};
