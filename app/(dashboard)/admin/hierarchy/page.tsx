'use client';

import { useState, useEffect } from 'react';
import { HierarchyFilters } from '@/components/hierarchy/HierarchyFilters';
import { HierarchySummaryCards } from '@/components/hierarchy/HierarchySummaryCards';
import { ProducerEconomicsTable, ManagerRollupTable, AgencyRollupTable, CarrierRollupTable } from '@/components/hierarchy/HierarchyTables';

export default function AdminHierarchyPage() {
    const [overview, setOverview] = useState(null);
    const [producers, setProducers] = useState([]);
    const [managers, setManagers] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [carriers, setCarriers] = useState([]);
    const [filters, setFilters] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const query = new URLSearchParams(filters).toString();
                const [oRes, pRes, mRes, aRes, cRes] = await Promise.all([
                    fetch(`/api/admin/hierarchy/overview?${query}`).then(r => r.json()),
                    fetch(`/api/admin/hierarchy/agents?${query}`).then(r => r.json()),
                    fetch(`/api/admin/hierarchy/managers?${query}`).then(r => r.json()),
                    fetch(`/api/admin/hierarchy/agencies?${query}`).then(r => r.json()),
                    fetch(`/api/admin/hierarchy/carriers?${query}`).then(r => r.json())
                ]);
                
                setOverview(oRes.data);
                setProducers(pRes.data);
                setManagers(mRes.data);
                setAgencies(aRes.data);
                setCarriers(cRes.data);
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
                <h1 className="text-3xl font-bold tracking-tight">Hierarchy Rollups & Economics (Admin)</h1>
            </div>

            <HierarchyFilters onFilterChange={setFilters} />

            {loading ? <div className="p-8 text-center text-gray-500">Loading Hierarchy Economics...</div> : (
            <>
                <HierarchySummaryCards data={overview} />

            <div className="grid gap-8 grid-cols-1 lg:grid-cols-2">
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
                        <h3 className="font-semibold leading-none tracking-tight">Agency Performance</h3>
                    </div>
                    <div className="p-6 pt-0">
                        <AgencyRollupTable data={agencies} />
                    </div>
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

            <div className="rounded-xl border bg-card text-card-foreground shadow">
                <div className="p-6 pb-4">
                    <h3 className="font-semibold leading-none tracking-tight">Carrier Economics</h3>
                </div>
                <div className="p-6 pt-0">
                    <CarrierRollupTable data={carriers} />
                </div>
            </div>
            </>
            )}
        </div>
    );
}
