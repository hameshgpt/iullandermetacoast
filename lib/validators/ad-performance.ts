import { z } from 'zod';

export const webhookFactSchema = z.object({
    attribution_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD'),
    google_customer_id: z.string().optional().default('UNSPECIFIED'),
    campaign_id: z.string().optional().default('UNSPECIFIED'),
    campaign_name: z.string().nullable().optional(),
    ad_group_id: z.string().optional().default('UNSPECIFIED'),
    ad_group_name: z.string().nullable().optional(),
    keyword_id: z.string().optional().default('UNSPECIFIED'),
    spend_attributed: z.number().min(0).default(0),
    calls_attributed: z.number().int().min(0).default(0),
    qualified_calls_attributed: z.number().int().min(0).default(0),
    leads_attributed: z.number().int().min(0).default(0),
    sold_deals_attributed: z.number().int().min(0).default(0),
    did_number: z.string().nullable().optional(),
    did_label: z.string().nullable().optional(),
    landing_url: z.string().nullable().optional(),
});

export type WebhookFactDto = z.infer<typeof webhookFactSchema>;

export const webhookIntelligenceSchema = z.object({
    attribution_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be YYYY-MM-DD'),
    google_customer_id: z.string().optional().default('UNSPECIFIED'),
    campaign_id: z.string().optional().default('UNSPECIFIED'),
    campaign_name: z.string().nullable().optional(),
    ad_group_id: z.string().optional().default('UNSPECIFIED'),
    ad_group_name: z.string().nullable().optional(),
    keyword_id: z.string(),
    keyword_text: z.string().nullable().optional(),
    spend_attributed: z.number().min(0).default(0),
    calls_attributed: z.number().int().min(0).default(0),
    qualified_calls_attributed: z.number().int().min(0).default(0),
    leads_attributed: z.number().int().min(0).default(0),
    sold_deals_attributed: z.number().int().min(0).default(0),
    did_number: z.string().nullable().optional(),
    did_label: z.string().nullable().optional(),
    landing_url: z.string().nullable().optional(),
});

export type WebhookIntelligenceDto = z.infer<typeof webhookIntelligenceSchema>;

export interface AdPerformanceRowDto {
    agent_id: string;
    first_name: string;
    last_name: string;
    did_number?: string;
    did_label?: string;
    spend_attributed: number;
    calls_attributed: number;
    qualified_calls_attributed: number;
    sold_deals_attributed: number;
    cpa: number;
    cost_per_qualified_call: number;
    written_premium: number;
    paid_commission: number;
    net_margin: number;
    margin_per_dollar_spent: number;
}

export interface AdPerformanceResponseDto {
    rows: AdPerformanceRowDto[];
    summary: {
        total_spend: number;
        total_google_ads_spend?: number;
        agent_allocated_spend?: number;
        company_review_spend?: number;
        total_calls: number;
        total_qualified_calls: number;
        total_sold_deals: number;
        blended_cpa: number;
        blended_cost_per_qualified_call: number;
        total_written_premium: number;
        total_paid_commission: number;
        total_net_margin: number;
        blended_margin_per_dollar_spent: number;
        last_sync_time?: string;
        latest_attribution_date?: string;
        unallocated_spend_count?: number;
        unallocated_spend_total?: number;
        has_unmapped_spend?: boolean;
    };
}

export interface AgentEfficiencyBlockDto {
    spend_attributed: number;
    sold_deals_attributed: number;
    cpa: number;
    cost_per_qualified_call: number;
    written_premium: number;
    net_margin: number;
}

export interface TeamEfficiencyBlockDto {
    team_spend: number;
    team_sold_deals: number;
    team_cpa: number;
    best_agent_cpa: number;
    worst_agent_cpa: number;
    agent_rows: {
        agent_id: string;
        first_name: string;
        last_name: string;
        spend_attributed: number;
        sold_deals_attributed: number;
        cpa: number;
        written_premium: number;
        net_margin: number;
    }[];
}

export interface KeywordIntelligenceRowDto {
    campaign_name: string;
    ad_group_name: string;
    keyword_text: string;
    did_number: string | null;
    did_label: string | null;
    spend_attributed: number;
    calls_attributed: number;
    qualified_calls_attributed: number;
    leads_attributed: number;
    sold_deals_attributed: number;
    cpa: number;
    cost_per_qualified_call: number;
}

export interface KeywordIntelligenceResponseDto {
    rows: KeywordIntelligenceRowDto[];
}
