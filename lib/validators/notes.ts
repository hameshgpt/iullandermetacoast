import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const createNoteSchema = z.object({
  entity_type: z.enum(['LEAD', 'CLIENT', 'APPLICATION', 'POLICY']),
  entity_id: z.string().uuid(),
  content: z.string().min(1, 'Note content cannot be empty.'),
  visibility: z.enum(['PUBLIC', 'INTERNAL', 'MANAGEMENT_ONLY']).default('INTERNAL')
});

export const updateNoteSchema = z.object({
  content: z.string().min(1).optional(),
  visibility: z.enum(['PUBLIC', 'INTERNAL', 'MANAGEMENT_ONLY']).optional()
});

export const noteListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  entityType: z.string(),
  entityId: z.string().uuid()
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type NoteListFilters = z.infer<typeof noteListQuerySchema>;

export type NoteDto = {
  id: string;
  author_user_id: string;
  entity_type: string;
  entity_id: string;
  content: string;
  visibility: string;
  created_at: string;
  updated_at: string;
};
