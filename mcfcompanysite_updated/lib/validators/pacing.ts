import { z } from 'zod';
import { dateRangeQuerySchema } from './shared';

export const pacingQuerySchema = dateRangeQuerySchema.extend({
    targetUserId: z.string().uuid().optional()
});

export type PacingQueryFilters = z.infer<typeof pacingQuerySchema>;

export type PacingTeamDto = {
    current_month_commission: number;
    current_month_override: number;
    projected_month_end_commission: number;
    projected_month_end_override: number;
    
    // Action Layer Additions
    agents_behind_pace: number;
    agents_above_pace: number;
    active_needs_review_count: number;
};

export type ActiveSignal = 'COMP_REVIEW' | 'CRITICAL_UNDER' | 'WEAK_MARGIN' | 'BEHIND_PACE' | 'STRONG_PERFORMER' | 'NOMINAL';

export type PacingAgentDto = {
    agent_id: string;
    agent_name: string;
    current_commission: number;
    current_override: number;
    monthly_goal: number;
    pace_percentage: number;
    projected_finish: number;
    written_premium: number; 
    deal_count: number;
    
    // Action Layer Additions
    unresolved_comp_issues: number;
    active_signal: ActiveSignal;
    
    // Goal Management Additions
    goal_updated_at?: string;
    goal_updated_by?: string;
};

export type AtRiskDto = {
    agent_id: string;
    agent_name: string;
    reason: string;
    severity: 'WARNING' | 'CRITICAL';
};

export type PerformanceIntelligenceDto = {
    teamStats: PacingTeamDto;
    agentPacing: PacingAgentDto[];
    atRisk: AtRiskDto[];
};
