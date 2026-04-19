import { z } from 'zod';

export const TaskTypeEnum = z.enum(['COMP_REVIEW', 'PACING_INTERVENTION', 'MARGIN_REVIEW', 'MANUAL_FOLLOWUP']);
export const TaskStatusEnum = z.enum(['OPEN', 'IN_PROGRESS', 'DONE']);
export const TaskPriorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);

export const CreateTaskSchema = z.object({
    task_type: TaskTypeEnum,
    linked_entity_type: z.string().optional(),
    linked_entity_id: z.string().optional(),
    title: z.string().min(1, 'Title mapping strictly required'),
    description: z.string().optional(),
    priority: TaskPriorityEnum.default('MEDIUM'),
    assigned_to_user_id: z.string().uuid().optional().nullable()
});

export const taskListQuerySchema = z.object({
    page: z.coerce.number().min(1).default(1),
    pageSize: z.coerce.number().min(1).max(100).default(50),
    assigned_to_user_id: z.string().uuid().optional(),
    status: TaskStatusEnum.optional(),
    linked_entity_type: z.string().optional(),
    linked_entity_id: z.string().uuid().optional(),
});

export const UpdateTaskStatusSchema = z.object({
    status: TaskStatusEnum
});

export const updateTaskSchema = z.object({
    title: z.string().min(1, 'Title mapping strictly required').optional(),
    description: z.string().optional(),
    priority: TaskPriorityEnum.optional(),
    status: TaskStatusEnum.optional()
});

export const completeTaskSchema = z.object({
    resolution_notes: z.string().optional()
});


export const AssignTaskSchema = z.object({
    assigned_to_user_id: z.string().uuid().nullable()
});

export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;
export type UpdateTaskStatusInput = z.infer<typeof UpdateTaskStatusSchema>;
export type AssignTaskInput = z.infer<typeof AssignTaskSchema>;

export interface TaskDto {
    id: string;
    task_type: z.infer<typeof TaskTypeEnum>;
    linked_entity_type: string | null;
    linked_entity_id: string | null;
    title: string;
    description: string | null;
    priority: z.infer<typeof TaskPriorityEnum>;
    status: z.infer<typeof TaskStatusEnum>;
    metadata: any;
    assigned_to_user_id: string | null;
    created_by_user_id: string;
    assigned_user_name?: string;
    creator_user_name?: string;
    due_at: string | null;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
}
