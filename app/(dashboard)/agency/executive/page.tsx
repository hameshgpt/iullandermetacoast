"use client";
import React, { useEffect, useState } from 'react';
import { ExecutiveOverviewCards } from '@/components/executive/ExecutiveOverviewCards';
import { TrendSeriesTable } from '@/components/executive/TrendSeriesTable';
import { ManagerBenchmarkTable } from '@/components/executive/ManagerBenchmarkTable';
import { ProducerBenchmarkTable } from '@/components/executive/ProducerBenchmarkTable';
import { RevenueQualityTable } from '@/components/executive/RevenueQualityTable';
import { ConcentrationRiskTable } from '@/components/executive/ConcentrationRiskTable';
import { CohortEconomicsTable } from '@/components/executive/CohortEconomicsTable';
import { ExecutiveFilters } from '@/components/executive/ExecutiveFilters';

export default function AgencyExecutivePage() {
    const [data, setData] = useState<any>({});
    
    useEffect(() => {
        Promise.all([
            fetch('/api/agency/executive/overview').then(r=>r.json()),
            fetch('/api/agency/executive/trends').then(r=>r.json()),
            fetch('/api/agency/executive/managers').then(r=>r.json()),
            fetch('/api/agency/executive/producers').then(r=>r.json()),
            fetch('/api/agency/executive/concentration').then(r=>r.json()),
            fetch('/api/agency/executive/cohorts').then(r=>r.json())
        ]).then(([ov, tr, mgr, prod, conc, coh]) => {
            setData({
                overview: ov.data,
                trends: tr.data,
                managers: mgr.data,
                producers: prod.data,
                concentration: conc.data,
                cohorts: coh.data
            });
        });
    }, []);

    return (
        <div className="p-6 max-w-[1600px] mx-auto">
            <h1 className="text-3xl font-bold mb-6">Agency Executive Command Center</h1>
            <ExecutiveFilters />
            <ExecutiveOverviewCards data={data.overview} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ConcentrationRiskTable data={data.concentration} />
                <RevenueQualityTable data={data.overview ? [data.overview] : []} title="Agency Revenue Quality" />
            </div>
            <TrendSeriesTable data={data.trends} />
            <CohortEconomicsTable data={data.cohorts} />
            <ManagerBenchmarkTable data={data.managers} />
            <ProducerBenchmarkTable data={data.producers} />
        </div>
    );
}
