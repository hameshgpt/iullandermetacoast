'use client';
import { useState } from 'react';
import { AnalyticsFilters } from '@/components/analytics/AnalyticsFilters';
import { ExecutiveOverviewCards } from '@/components/analytics/ExecutiveOverviewCards';
import { PipelineForecastTable } from '@/components/analytics/PipelineForecastTable';
import { AgingRiskTable } from '@/components/analytics/AgingRiskTable';
import { CapacityPlanningTable } from '@/components/analytics/CapacityPlanningTable';
import { CashVisibilityCards } from '@/components/analytics/CashVisibilityCards';
import { AgencyRollupTable } from '@/components/analytics/AgencyRollupTable';

export default function AdminAnalyticsPage() {
    const [filters, setFilters] = useState({});
    const baseUrl = '/api/admin/analytics';

    return (
        <div className="p-6 max-w-[1400px] mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Global Management Analytics</h1>
                <p className="text-muted-foreground mt-2">Executive oversight, pipeline forecasting, and operational capacity across all agencies.</p>
            </div>
            
            <AnalyticsFilters onFilterChange={setFilters} />
            
            <ExecutiveOverviewCards baseUrl={baseUrl} filters={filters} />
            <CashVisibilityCards baseUrl={baseUrl} filters={filters} />
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PipelineForecastTable baseUrl={baseUrl} filters={filters} />
                <AgencyRollupTable baseUrl={baseUrl} filters={filters} />
            </div>
            
            <AgingRiskTable baseUrl={baseUrl} filters={filters} />
            <CapacityPlanningTable baseUrl={baseUrl} filters={filters} />
        </div>
    );
}