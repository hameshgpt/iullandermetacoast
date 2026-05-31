'use client';
import { useState } from 'react';
import { AnalyticsFilters } from '@/components/analytics/AnalyticsFilters';
import { ExecutiveOverviewCards } from '@/components/analytics/ExecutiveOverviewCards';
import { PipelineForecastTable } from '@/components/analytics/PipelineForecastTable';
import { AgingRiskTable } from '@/components/analytics/AgingRiskTable';
import { CapacityPlanningTable } from '@/components/analytics/CapacityPlanningTable';
import { CashVisibilityCards } from '@/components/analytics/CashVisibilityCards';

export default function AgencyAnalyticsPage() {
    const [filters, setFilters] = useState({});
    const baseUrl = '/api/agency/analytics';

    return (
        <div className="p-6 max-w-[1400px] mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold tracking-tight text-slate-100">Agency Management Analytics</h1>
                <p className="text-muted-foreground mt-2">Pipeline forecasting and operational capacity for your organization.</p>
            </div>
            
            <AnalyticsFilters onFilterChange={setFilters} />
            
            <ExecutiveOverviewCards baseUrl={baseUrl} filters={filters} />
            <CashVisibilityCards baseUrl={baseUrl} filters={filters} />
            
            <PipelineForecastTable baseUrl={baseUrl} filters={filters} />
            <AgingRiskTable baseUrl={baseUrl} filters={filters} />
            <CapacityPlanningTable baseUrl={baseUrl} filters={filters} />
        </div>
    );
}