import { z } from 'zod';
import { createClientSchema } from './clients';
import { createApplicationSchema } from './applications';

export const createUnifiedDealSchema = z.object({
  client: createClientSchema,
  application: createApplicationSchema.omit({ client_id: true }).optional()
});

export type CreateUnifiedDealInput = z.infer<typeof createUnifiedDealSchema>;
