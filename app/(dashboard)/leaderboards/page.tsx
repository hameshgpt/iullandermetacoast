'use client';

import * as React from 'react';
import { AgentPerformanceTable } from '@/components/dashboards/performance-tables';

export default function LeaderboardsPage() {
    return (
        <div className="w-full max-w-6xl mx-auto space-y-6">
            <AgentPerformanceTable />
        </div>
    );
}
