const fs = require('fs');
const path = require('path');

const components = [
    'ExecutiveOverviewCards',
    'TrendSeriesTable',
    'AgencyBenchmarkTable',
    'ManagerBenchmarkTable',
    'ProducerBenchmarkTable',
    'RevenueQualityTable',
    'ConcentrationRiskTable',
    'CohortEconomicsTable',
    'ExecutiveFilters'
];

const dir = path.join(__dirname, 'components/executive');
fs.mkdirSync(dir, { recursive: true });

components.forEach(c => {
    const content = `"use client";
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function ${c}({ data, title = "${c.replace(/([A-Z])/g, ' $1').trim()}" }: { data: any[], title?: string }) {
    if (!data || data.length === 0) return <Card><CardHeader><CardTitle>{title}</CardTitle></CardHeader><CardContent>No data available.</CardContent></Card>;
    
    // Quick heuristic for object keys
    const keys = Object.keys(data[0] || {}).filter(k => !k.includes('id') && k !== 'created_at');

    return (
        <Card className="mb-6">
            <CardHeader>
                <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
                <Table>
                    <TableHeader>
                        <TableRow>
                            {keys.map(k => <TableHead key={k} className="whitespace-nowrap">{k.replace(/_/g, ' ').toUpperCase()}</TableHead>)}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {data.map((row, i) => (
                            <TableRow key={i}>
                                {keys.map(k => (
                                    <TableCell key={k} className="whitespace-nowrap">
                                        {typeof row[k] === 'number' ? row[k].toLocaleString() : String(row[k] || '-')}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
`;
    // For ExecutiveOverviewCards, tweak it to handle object instead of array
    let finalContent = content;
    if (c === 'ExecutiveOverviewCards') {
        finalContent = `"use client";
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function ExecutiveOverviewCards({ data }: { data: any }) {
    if (!data) return null;
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Placed Policies</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{data.placed_policies || 0}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Gross Commission</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">\${Number(data.gross_commission || 0).toLocaleString()}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Net After Chargebacks</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">\${Number(data.net_after_chargebacks || 0).toLocaleString()}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Persistency (90D)</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{(Number(data.persistency_90 || 0)*100).toFixed(1)}%</p></CardContent></Card>
        </div>
    );
}
`;
    }
    if (c === 'ExecutiveFilters') {
        finalContent = `"use client";
import React from 'react';
export function ExecutiveFilters() {
    return <div className="mb-6 p-4 bg-muted/30 rounded-lg border">Filters Placeholders</div>;
}
`;
    }
    if (c === 'ConcentrationRiskTable') {
        finalContent = `"use client";
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function ConcentrationRiskTable({ data }: { data: any }) {
    if (!data) return null;
    return (
        <Card className="mb-6">
            <CardHeader><CardTitle>Concentration Risk</CardTitle></CardHeader>
            <CardContent>
                <div className="grid grid-cols-3 gap-4">
                    <div>
                        <p className="text-sm text-muted-foreground">Top 1 {data.entity_type} Share</p>
                        <p className="text-xl font-bold">{(Number(data.top_1_share || 0)*100).toFixed(1)}%</p>
                    </div>
                    <div>
                        <p className="text-sm text-muted-foreground">Top 5 {data.entity_type} Share</p>
                        <p className="text-xl font-bold">{(Number(data.top_5_share || 0)*100).toFixed(1)}%</p>
                    </div>
                    <div>
                        <p className="text-sm text-muted-foreground">Top 10 {data.entity_type} Share</p>
                        <p className="text-xl font-bold">{(Number(data.top_10_share || 0)*100).toFixed(1)}%</p>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
`;
    }

    fs.writeFileSync(path.join(dir, c + '.tsx'), finalContent);
});

// Admin Page
const adminPagePath = path.join(__dirname, 'app/(dashboard)/admin/executive');
fs.mkdirSync(adminPagePath, { recursive: true });
fs.writeFileSync(path.join(adminPagePath, 'page.tsx'), `"use client";
import React, { useEffect, useState } from 'react';
import { ExecutiveOverviewCards } from '@/components/executive/ExecutiveOverviewCards';
import { TrendSeriesTable } from '@/components/executive/TrendSeriesTable';
import { AgencyBenchmarkTable } from '@/components/executive/AgencyBenchmarkTable';
import { ManagerBenchmarkTable } from '@/components/executive/ManagerBenchmarkTable';
import { ProducerBenchmarkTable } from '@/components/executive/ProducerBenchmarkTable';
import { RevenueQualityTable } from '@/components/executive/RevenueQualityTable';
import { ConcentrationRiskTable } from '@/components/executive/ConcentrationRiskTable';
import { CohortEconomicsTable } from '@/components/executive/CohortEconomicsTable';
import { ExecutiveFilters } from '@/components/executive/ExecutiveFilters';

export default function AdminExecutivePage() {
    const [data, setData] = useState<any>({});
    
    useEffect(() => {
        Promise.all([
            fetch('/api/admin/executive/overview').then(r=>r.json()),
            fetch('/api/admin/executive/trends').then(r=>r.json()),
            fetch('/api/admin/executive/agencies').then(r=>r.json()),
            fetch('/api/admin/executive/managers').then(r=>r.json()),
            fetch('/api/admin/executive/producers').then(r=>r.json()),
            fetch('/api/admin/executive/concentration').then(r=>r.json()),
            fetch('/api/admin/executive/cohorts').then(r=>r.json())
        ]).then(([ov, tr, ag, mgr, prod, conc, coh]) => {
            setData({
                overview: ov.data,
                trends: tr.data,
                agencies: ag.data,
                managers: mgr.data,
                producers: prod.data,
                concentration: conc.data,
                cohorts: coh.data
            });
        });
    }, []);

    return (
        <div className="p-6 max-w-[1600px] mx-auto">
            <h1 className="text-3xl font-bold mb-6">Global Executive Command Center</h1>
            <ExecutiveFilters />
            <ExecutiveOverviewCards data={data.overview} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ConcentrationRiskTable data={data.concentration} />
                <RevenueQualityTable data={data.overview ? [data.overview] : []} title="Global Revenue Quality" />
            </div>
            <TrendSeriesTable data={data.trends} />
            <CohortEconomicsTable data={data.cohorts} />
            <AgencyBenchmarkTable data={data.agencies} />
            <ManagerBenchmarkTable data={data.managers} />
            <ProducerBenchmarkTable data={data.producers} />
        </div>
    );
}
`);

// Agency Page
const agencyPagePath = path.join(__dirname, 'app/(dashboard)/agency/executive');
fs.mkdirSync(agencyPagePath, { recursive: true });
fs.writeFileSync(path.join(agencyPagePath, 'page.tsx'), `"use client";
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
`);
console.log("Generated components and pages");
