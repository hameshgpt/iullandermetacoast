'use client';

import { useState, useEffect } from 'react';
import { AttributionFilters } from '@/components/attribution/AttributionFilters';
import { AttributionSummaryCards } from '@/components/attribution/AttributionSummaryCards';
import { 
    AgentAttributionTable, 
    ManagerAttributionTable,
    UnallocatedSpendTable
} from '@/components/attribution/AttributionTables';

export default function AgencyAttributionDashboard() {
    const [overview, setOverview] = useState(null);
    const [agents, setAgents] = useState([]);
    const [managers, setManagers] = useState([]);
    const [unallocated, setUnallocated] = useState([]);
    const [filters, setFilters] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const query = new URLSearchParams(filters).toString();
                const [oRes, agRes, mRes, uRes] = await Promise.all([
                    fetch(`/api/agency/attribution/overview?${query}`).then(r => r.json()),
                    fetch(`/api/agency/attribution/agents?${query}`).then(r => r.json()),
                    fetch(`/api/agency/attribution/managers?${query}`).then(r => r.json()),
                    fetch(`/api/agency/attribution/unallocated?${query}`).then(r => r.json())
                ]);
                
                setOverview(oRes.data);
                setAgents(agRes.data || []);
                setManagers(mRes.data || []);
                setUnallocated(uRes.data || []);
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
                <h1 className="text-3xl font-bold tracking-tight">Downline Spend & Attribution</h1>
            </div>

            <AttributionFilters onFilterChange={setFilters} />

            {loading ? <div className="p-8 text-center text-gray-500">Loading Downline Attribution...</div> : (
            <>
                <AttributionSummaryCards data={overview} />

                <div className="grid gap-8 grid-cols-1 lg:grid-cols-2">
                    <AgentAttributionTable data={agents} />
                    <ManagerAttributionTable data={managers} />
                </div>
                
                <div className="grid gap-8 grid-cols-1">
                    <UnallocatedSpendTable data={unallocated} />
                </div>
            </>
            )}
        </div>
    );
}
