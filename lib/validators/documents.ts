import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

const ALLOWED_MIME_TYPES = [
    'application/pdf', 
    'image/jpeg', 
    'image/png', 
    'text/plain', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

export const createDocumentSchema = z.object({
  entity_type: z.enum(['LEAD', 'CLIENT', 'APPLICATION', 'POLICY']),
  entity_id: z.string().uuid(),
  file_name: z.string().min(1),
  mime_type: z.string().refine(val => ALLOWED_MIME_TYPES.includes(val), { message: 'Unsupported file type.' }),
  file_size_bytes: z.number().max(25 * 1024 * 1024, 'File exceeds 25MB maximum limit.'),
  storage_key: z.string().min(1, 'Cloud storage reference key required.')
});

export const documentListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  entityType: z.string(),
  entityId: z.string().uuid()
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type DocumentListFilters = z.infer<typeof documentListQuerySchema>;

export type DocumentDto = {
  id: string;
  uploaded_by_user_id: string;
  entity_type: string;
  entity_id: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  storage_key: string;
  created_at: string;
};
