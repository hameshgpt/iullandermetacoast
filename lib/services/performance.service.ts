import { PoolClient } from 'pg';
import { withDbSessionContext, AppUser } from '../db/with-db-session';
import { z } from 'zod';

export type AgentPerformanceScore = {
    agent_id: string;
    agent_name: string;
    placed_premium: number;
    written_deals: number;
    placed_deals: number;
    conversion_rate: number;
    active_days: number;
    quality_score: number; // Max 100
};

export async function getAgentPerformanceRankings(user: AppUser, dateFrom?: number, dateTo?: number): Promise<AgentPerformanceScore[]> {
    return await withDbSessionContext(user, async (client) => {
        let pIdx = 1;
        const paramArgs: any[] = [];
        let dateClause = '';
        let polDateClause = '';

        if (dateFrom && dateTo) {
            dateClause = `AND a.submission_date >= TO_TIMESTAMP($1 / 1000.0) AND a.submission_date < TO_TIMESTAMP($2 / 1000.0)`;
            polDateClause = `AND p.effective_date >= TO_TIMESTAMP($1 / 1000.0) AND p.effective_date < TO_TIMESTAMP($2 / 1000.0)`;
            paramArgs.push(dateFrom, dateTo);
            pIdx = 3;
        }

        const { rows } = await client.query(`
            WITH written AS (
                SELECT u.id as agent_id, u.first_name, u.last_name,
                       COUNT(a.id) as written_deals,
                       COUNT(DISTINCT DATE(a.submission_date)) as active_days
                FROM users u
                LEFT JOIN applications a ON u.id = a.agent_id ${dateClause}
                WHERE u.role = 'AGENT'
                GROUP BY u.id, u.first_name, u.last_name
            ),
            placed AS (
                SELECT u.id as agent_id,
                       COUNT(p.id) as placed_deals,
                       COALESCE(SUM(p.annual_premium), 0) as placed_premium
                FROM users u
                LEFT JOIN policies p ON u.id = p.agent_id AND p.status = 'IN_FORCE' ${polDateClause}
                WHERE u.role = 'AGENT'
                GROUP BY u.id
            )
            SELECT w.agent_id, w.first_name, w.last_name, 
                   w.written_deals, w.active_days,
                   COALESCE(p.placed_deals, 0) as placed_deals, 
                   COALESCE(p.placed_premium, 0) as placed_premium
            FROM written w
            LEFT JOIN placed p ON w.agent_id = p.agent_id;
        `, paramArgs);

        if (rows.length === 0) return [];

        const maxPremium = Math.max(...rows.map(r => parseFloat(r.placed_premium)), 1); // Prevent div by 0

        // Assume standard 20 working days in a month for active days ratio cap
        const EXPECTED_ACTIVE_DAYS = 20;

        const scored: AgentPerformanceScore[] = rows.map(r => {
            const placedPremium = parseFloat(r.placed_premium);
            const writtenDeals = parseInt(r.written_deals, 10);
            const placedDeals = parseInt(r.placed_deals, 10);
            const activeDays = parseInt(r.active_days, 10);

            // 50% weight to Premium Output relative to max performer
            const premiumScore = (placedPremium / maxPremium) * 50;

            // 25% weight to Conversion Rate (Placed / Written)
            const conversionRate = writtenDeals > 0 ? (placedDeals / writtenDeals) : 0;
            const conversionScore = Math.min(conversionRate, 1) * 25;

            // 25% weight to Consistency (Days writing at least 1 app)
            const consistencyScore = Math.min(activeDays / EXPECTED_ACTIVE_DAYS, 1) * 25;

            // Total Quality Score
            let qualityScore = Math.round(premiumScore + conversionScore + consistencyScore);
            
            // Floor at 0 if no actions
            if (writtenDeals === 0 && placedPremium === 0) qualityScore = 0;

            return {
                agent_id: r.agent_id,
                agent_name: `${r.first_name} ${r.last_name}`,
                placed_premium: placedPremium,
                written_deals: writtenDeals,
                placed_deals: placedDeals,
                conversion_rate: Math.round(conversionRate * 100),
                active_days: activeDays,
                quality_score: qualityScore
            };
        });

        // Return highest quality scores first
        return scored.sort((a, b) => b.quality_score - a.quality_score);
    });
}
