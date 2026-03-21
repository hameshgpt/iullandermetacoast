import { z } from 'zod';
import { paginationQuerySchema, dateRangeQuerySchema } from './shared';

export const createTaskSchema = z.object({
  assigned_to_user_id: z.string().uuid(),
  related_entity_type: z.enum(['LEAD', 'CLIENT', 'APPLICATION', 'POLICY']).optional(),
  related_entity_id: z.string().uuid().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  description: z.string().min(1, 'Task description required'),
  due_date: z.string().datetime().optional()
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional()
});

export const completeTaskSchema = z.object({
  completion_notes: z.string().optional()
});

export const taskListQuerySchema = paginationQuerySchema.merge(dateRangeQuerySchema).extend({
  status: z.string().optional(),
  assignedToUserId: z.string().uuid().optional(),
  relatedEntityType: z.string().optional(),
  relatedEntityId: z.string().uuid().optional()
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type CompleteTaskInput = z.infer<typeof completeTaskSchema>;
export type TaskListFilters = z.infer<typeof taskListQuerySchema>;

export type TaskDto = {
  id: string;
  assigned_to_user_id: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  status: string;
  priority: string;
  description: string;
  due_date: string | null;
  created_by_system: boolean;
  task_origin: string | null;
  completed_at: string | null;
  completion_notes: string | null;
  created_at: string;
  updated_at: string;
};
