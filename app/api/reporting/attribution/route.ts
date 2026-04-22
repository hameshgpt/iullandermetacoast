import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth/require-user';
import { pool as connectionPool } from '@/lib/db/pool';
import { fetchAgentEfficiencyFacts } from '@/lib/repositories/leaderboards.repo';
import { fetchAgentsMetadata } from '@/lib/repositories/leaderboards.repo';
import { leaderboardQuerySchema } from '@/lib/validators/leaderboards';

export async function GET(request: NextRequest) {
    try {
        const user = await requireUser();
        if (user.role !== 'ADMIN' && user.role !== 'OPS') {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        const { searchParams } = new URL(request.url);
        const params = Object.fromEntries(searchParams.entries());
        
        // Use default leaderboard query validator to resolve dates
        const filters = leaderboardQuerySchema.parse({
            mode: 'written',
            period: params.period || 'month',
        });

        const client = await connectionPool.connect();

        try {
            const efficiencyFacts = await fetchAgentEfficiencyFacts(client, filters);
            const agentIds = Object.keys(efficiencyFacts);
            const metadata = await fetchAgentsMetadata(client, agentIds);

            const results = agentIds.map(id => {
                const efficiency = efficiencyFacts[id];
                const agent = metadata[id];
                return {
                    agent_id: id,
                    agent_name: agent ? `${agent.first_name} ${agent.last_name}` : 'Unknown',
                    ...efficiency
                };
            }).sort((a, b) => (b.spend_attributed || 0) - (a.spend_attributed || 0));

            return NextResponse.json({ data: results });
        } finally {
            client.release();
        }

    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
