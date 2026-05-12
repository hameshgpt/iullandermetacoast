'use client';
import { useState, useEffect } from 'react';
import { ChargebackOverviewCards } from '@/components/chargebacks/ChargebackOverviewCards';
import { ChargebackCaseTable } from '@/components/chargebacks/ChargebackCaseTable';
import { AgentChargebackExposureTable } from '@/components/chargebacks/AgentChargebackExposureTable';
import { ChargebackFilters } from '@/components/chargebacks/ChargebackFilters';

export default function AgencyChargebacksPage() {
    const [overview, setOverview] = useState(null);
    const [cases, setCases] = useState([]);
    const [agents, setAgents] = useState([]);
    const [filters, setFilters] = useState({});

    useEffect(() => {
        fetch('/api/agency/chargebacks/overview').then(r => r.json()).then(d => { if(d.ok) setOverview(d.data); });
        fetch('/api/agency/chargebacks/agents').then(r => r.json()).then(d => { if(d.ok) setAgents(d.data); });
    }, []);

    useEffect(() => {
        const query = new URLSearchParams(filters).toString();
        fetch('/api/agency/chargebacks?' + query).then(r => r.json()).then(d => { if(d.ok) setCases(d.data); });
    }, [filters]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-6">Chargeback Accounting</h1>
            <ChargebackOverviewCards data={overview} />
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Agent Exposure</h2>
                <AgentChargebackExposureTable data={agents} />
            </div>
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Chargeback Cases</h2>
                <ChargebackFilters filters={filters} setFilters={setFilters} />
                <ChargebackCaseTable data={cases} basePath="/agency/chargebacks" />
            </div>
        </div>
    );
}