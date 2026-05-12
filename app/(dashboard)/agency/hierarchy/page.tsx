'use client';

import { useState, useEffect } from 'react';
import { HierarchyFilters } from '@/components/hierarchy/HierarchyFilters';
import { HierarchySummaryCards } from '@/components/hierarchy/HierarchySummaryCards';
import { ProducerEconomicsTable, ManagerRollupTable } from '@/components/hierarchy/HierarchyTables';

export default function AgencyHierarchyPage() {
    const [overview, setOverview] = useState(null);
    const [producers, setProducers] = useState([]);
    const [managers, setManagers] = useState([]);
    const [filters, setFilters] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const query = new URLSearchParams(filters).toString();
                const [oRes, pRes, mRes] = await Promise.all([
                    fetch(`/api/agency/hierarchy/overview?${query}`).then(r => r.json()),
                    fetch(`/api/agency/hierarchy/agents?${query}`).then(r => r.json()),
                    fetch(`/api/agency/hierarchy/managers?${query}`).then(r => r.json())
                ]);
                
                setOverview(oRes.data);
                setProducers(pRes.data);
                setManagers(mRes.data);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [filters]);

    return (
        <div className="p-8 max-w-[1600px] mx-auto space-y-8">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold tracking-tight">Downline Profitability & Economics</h1>
            </div>

            <HierarchyFilters onFilterChange={setFilters} />

            {loading ? <div className="p-8 text-center text-gray-500">Loading Downline Economics...</div> : (
            <>
                <HierarchySummaryCards data={overview} />

            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 pb-4">
                    <h3 className="font-semibold leading-none tracking-tight">Manager Overrides & Rollups</h3>
                </div>
                <div className="p-6 pt-0">
                    <ManagerRollupTable data={managers} />
                </div>
            </div>

            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 pb-4">
                    <h3 className="font-semibold leading-none tracking-tight">Producer Economics & Downline Exposure</h3>
                </div>
                <div className="p-6 pt-0">
                    <ProducerEconomicsTable data={producers} />
                </div>
            </div>
            </>
            )}
        </div>
    );
}
