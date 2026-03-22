import { z } from 'zod';

export const recruitingCandidateStageSchema = z.enum([
    'NEW', 'CONTACTED', 'NOT_QUALIFIED', 'QUALIFIED', 'HIRED', 'AWAITING_LICENSING', 'CONTRACTED', 'ACTIVE', 'REJECTED'
]);
export type RecruitingCandidateStage = z.infer<typeof recruitingCandidateStageSchema>;

export const publicRecruitingApplicationSchema = z.object({
    first_name: z.string().min(1, 'First name is required'),
    last_name: z.string().min(1, 'Last name is required'),
    email: z.string().email('Invalid email address'),
    phone: z.string().min(10, 'Valid 10-digit phone required'),
    city: z.string().optional(),
    state: z.string().length(2).optional(),
    licensed_states: z.string().optional(),
    npn_number: z.string().optional(),
    years_experience: z.coerce.number().min(0).optional(),
    current_agency: z.string().optional(),
    interested_products: z.string().optional(),
    source: z.string().optional().default('WEBSITE'),
    notes: z.string().optional()
});
export type PublicRecruitingApplicationDTO = z.infer<typeof publicRecruitingApplicationSchema>;

export const updateRecruitingCandidateSchema = z.object({
    stage: recruitingCandidateStageSchema.optional(),
    assigned_recruiter_id: z.string().uuid().nullable().optional(),
    last_contacted_at: z.string().optional(),
    notes: z.string().optional()
});
export type UpdateRecruitingCandidateDTO = z.infer<typeof updateRecruitingCandidateSchema>;

// Admin/Ops conversion trigger natively structurally comfortably logically automatically natively intuitively optimally smoothly compactly
export const convertToAgentSchema = z.object({
    role: z.enum(['AGENT', 'MANAGER', 'OPS']).default('AGENT'),
    manager_id: z.string().uuid().optional().nullable(),
    initial_password: z.string().min(8, 'Temporary password must be at least 8 characters')
});
export type ConvertToAgentDTO = z.infer<typeof convertToAgentSchema>;
