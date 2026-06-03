import { z } from 'zod';

export const CreateInviteSchema = z.object({
    first_name: z.string().min(1).max(100),
    last_name: z.string().min(1).max(100),
    email: z.string().email().max(255),
    invited_role: z.enum(['ORG_OWNER', 'ORG_MANAGER', 'ORG_AGENT']),
    reports_to_user_id: z.string().uuid().nullable().optional()
});

export const AcceptInviteSchema = z.object({
    invite_token: z.string().min(10),
    password: z.string().min(8).max(100)
});
