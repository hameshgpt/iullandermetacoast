'use client';

import { useState, useEffect } from 'react';
import { AttributionFilters } from '@/components/attribution/AttributionFilters';
import { AttributionSummaryCards } from '@/components/attribution/AttributionSummaryCards';
import { 
    AgentAttributionTable, 
    ManagerAttributionTable, 
    AgencyAttributionTable, 
    SpendBatchTable,
    UnallocatedSpendTable,
    AmbiguousSpendTable
} from '@/components/attribution/AttributionTables';

export default function AdminAttributionDashboard() {
    const [overview, setOverview] = useState(null);
    const [batches, setBatches] = useState([]);
    const [agents, setAgents] = useState([]);
    const [managers, setManagers] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [unallocated, setUnallocated] = useState([]);
    const [ambiguous, setAmbiguous] = useState([]);
    const [filters, setFilters] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const query = new URLSearchParams(filters).toString();
                const [oRes, bRes, agRes, mRes, aRes, uRes, amRes] = await Promise.all([
                    fetch(`/api/admin/attribution/overview?${query}`).then(r => r.json()),
                    fetch(`/api/admin/attribution/batches?${query}`).then(r => r.json()),
                    fetch(`/api/admin/attribution/agents?${query}`).then(r => r.json()),
                    fetch(`/api/admin/attribution/managers?${query}`).then(r => r.json()),
                    fetch(`/api/admin/attribution/agencies?${query}`).then(r => r.json()),
                    fetch(`/api/admin/attribution/unallocated?${query}`).then(r => r.json()),
                    fetch(`/api/admin/attribution/ambiguous?${query}`).then(r => r.json())
                ]);
                
                setOverview(oRes.data);
                setBatches(bRes.data || []);
                setAgents(agRes.data || []);
                setManagers(mRes.data || []);
                setAgencies(aRes.data || []);
                setUnallocated(uRes.data || []);
                setAmbiguous(amRes.data || []);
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
                <h1 className="text-3xl font-bold tracking-tight">Attribution Truth & Spend Allocation</h1>
            </div>

            <AttributionFilters onFilterChange={setFilters} />

            {loading ? <div className="p-8 text-center text-gray-500">Loading Attribution Data...</div> : (
            <>
                <AttributionSummaryCards data={overview} />

                <div className="grid gap-8 grid-cols-1">
                    <SpendBatchTable data={batches} />
                </div>

                <div className="grid gap-8 grid-cols-1 lg:grid-cols-2">
                    <AgentAttributionTable data={agents} />
                    <ManagerAttributionTable data={managers} />
                </div>

                <div className="grid gap-8 grid-cols-1 lg:grid-cols-2">
                    <AgencyAttributionTable data={agencies} />
                    <div className="space-y-8">
                        <UnallocatedSpendTable data={unallocated} />
                        <AmbiguousSpendTable data={ambiguous} />
                    </div>
                </div>
            </>
            )}
        </div>
    );
}
