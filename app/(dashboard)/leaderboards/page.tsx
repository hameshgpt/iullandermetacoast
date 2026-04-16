'use client';

import * as React from 'react';
import { AgentPerformanceTable } from '@/components/dashboards/performance-tables';
import { EntityHeader } from '@/components/ui/entity-header';

export default function LeaderboardsPage() {
    return (
        <div className="w-full relative space-y-6">
            <EntityHeader 
                title="Leaderboards" 
                subtitle="Live carrier and agency production rankings." 
            />
            <div className="pt-2">
                <AgentPerformanceTable />
            </div>
        </div>
    );
}
