import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const createClientSchema = z.object({
  source_lead_id: z.string().uuid().optional(),
  assigned_agent_id: z.string().uuid().optional(),
  first_name: z.string().min(1, 'First name required'),
  last_name: z.string().min(1, 'Last name required'),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address_line_1: z.string().optional(),
  address_line_2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().length(2).optional(),
  zip: z.string().optional(),
  date_of_birth: z.string().optional() // Plaintext input, encrypted by service
});

export const updateClientSchema = createClientSchema.partial().extend({
  status: z.enum(['ACTIVE', 'INACTIVE', 'DECEASED']).optional()
});

export const clientListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  agentId: z.string().uuid().optional()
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
  email: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  // Note: DOB remains isolated or returned explicitly via explicit decryption routes
  // encrypted_dob is hidden from standard DTOs
};
