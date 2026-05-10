import { z } from 'zod';

export const recruitingCandidateStageSchema = z.enum([
    'NEW', 'CONTACTED', 'NOT_QUALIFIED', 'QUALIFIED', 'HIRED', 'AWAITING_LICENSING', 'CONTRACTED', 'ACTIVE', 'REJECTED'
]);
export type RecruitingCandidateStage = z.infer<typeof recruitingCandidateStageSchema>;

export const publicRecruitingApplicationSchema = z.object({
    first_name: z.string().trim().min(1, 'First name is required'),
    last_name: z.string().trim().min(1, 'Last name is required'),
    email: z.string().trim().toLowerCase().email('Invalid email address'),
    phone: z.string().transform(v => v.replace(/\D/g, '')).refine(v => v.length === 10 || (v.length === 11 && v.startsWith('1')), { message: 'Valid 10-digit US phone required' }),
    city: z.string().trim().transform(v => v === '' ? undefined : v).optional(),
    state: z.string().trim().transform(v => v === '' ? undefined : v).optional(),
    licensed_states: z.string().trim().transform(v => v === '' ? undefined : v).optional(),
    npn_number: z.string().trim().transform(v => v === '' ? undefined : v).optional(),
    years_experience: z.coerce.number().min(0).optional(),
    current_agency: z.string().trim().transform(v => v === '' ? undefined : v).optional(),
    interested_products: z.string().trim().transform(v => v === '' ? undefined : v).optional(),
    source: z.string().trim().default('WEBSITE'),
    notes: z.string().trim().transform(v => v === '' ? undefined : v).optional()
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
    organization_id: z.string().uuid(),
    membership_role: z.enum(['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER', 'ORG_AGENT']).default('ORG_AGENT'),
    reports_to_user_id: z.string().uuid().optional().nullable(),
    initial_password: z.string().min(8, 'Temporary password must be at least 8 characters')
});
export type ConvertToAgentDTO = z.infer<typeof convertToAgentSchema>;
