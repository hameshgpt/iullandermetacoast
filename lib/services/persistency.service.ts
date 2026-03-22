import { PoolClient } from 'pg';
import { withDbSessionContext, AppUser } from '../db/with-db-session';

export type PersistencyMetrics = {
    total_placed_policies: number;
    total_placed_premium: number;
    active_policies: number;
    active_premium: number;
    lapsed_cancelled_count: number;
    persistency_rate: number;
    premium_retention: number;
};

export async function getPersistencyMetrics(user: AppUser, targetAgentId?: string): Promise<PersistencyMetrics> {
    return await withDbSessionContext(user, async (client: PoolClient) => {
        const paramArgs: any[] = [];
        let agentFilter = '';
        
        if (user.role === 'AGENT') {
            agentFilter = `AND agent_id = $1`;
            paramArgs.push(user.id);
        } else if (targetAgentId) {
            agentFilter = `AND agent_id = $1`;
            paramArgs.push(targetAgentId);
        }

        const { rows } = await client.query(`
            SELECT 
                COUNT(*) as total_placed,
                COALESCE(SUM(annual_premium), 0) as total_premium,
                SUM(CASE WHEN status = 'IN_FORCE' THEN 1 ELSE 0 END) as active_count,
                COALESCE(SUM(CASE WHEN status = 'IN_FORCE' THEN annual_premium ELSE 0 END), 0) as active_premium,
                SUM(CASE WHEN status IN ('CANCELLED', 'LAPSED') THEN 1 ELSE 0 END) as lapsed_count
            FROM policies 
            WHERE status IN ('IN_FORCE', 'CANCELLED', 'LAPSED')
            ${agentFilter}
        `, paramArgs);

        const row = rows[0];
        const totalPlaced = parseInt(row.total_placed || '0', 10);
        const totalPremium = parseFloat(row.total_premium || '0');
        const activeCount = parseInt(row.active_count || '0', 10);
        const activePremium = parseFloat(row.active_premium || '0');
        const lapsedCount = parseInt(row.lapsed_count || '0', 10);

        return {
            total_placed_policies: totalPlaced,
            total_placed_premium: totalPremium,
            active_policies: activeCount,
            active_premium: activePremium,
            lapsed_cancelled_count: lapsedCount,
            persistency_rate: totalPlaced > 0 ? (activeCount / totalPlaced) * 100 : 0,
            premium_retention: totalPremium > 0 ? (activePremium / totalPremium) * 100 : 0
        };
    });
}
