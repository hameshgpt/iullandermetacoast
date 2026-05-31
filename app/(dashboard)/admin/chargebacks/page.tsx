'use client';
import { useState, useEffect } from 'react';
import { ChargebackOverviewCards } from '@/components/chargebacks/ChargebackOverviewCards';
import { ChargebackCaseTable } from '@/components/chargebacks/ChargebackCaseTable';
import { AgencyChargebackExposureTable } from '@/components/chargebacks/AgencyChargebackExposureTable';
import { ChargebackFilters } from '@/components/chargebacks/ChargebackFilters';

export default function AdminChargebacksPage() {
    const [overview, setOverview] = useState(null);
    const [cases, setCases] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [filters, setFilters] = useState({});

    useEffect(() => {
        fetch('/api/admin/chargebacks/overview').then(r => r.json()).then(d => { if(d.ok) setOverview(d.data); });
        fetch('/api/admin/chargebacks/agencies').then(r => r.json()).then(d => { if(d.ok) setAgencies(d.data); });
    }, []);

    useEffect(() => {
        const query = new URLSearchParams(filters).toString();
        fetch('/api/admin/chargebacks?' + query).then(r => r.json()).then(d => { if(d.ok) setCases(d.data); });
    }, [filters]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-6 text-slate-100">Chargeback Accounting Engine</h1>
            <ChargebackOverviewCards data={overview} />
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4 text-slate-200">Agency Exposure</h2>
                <AgencyChargebackExposureTable data={agencies} />
            </div>
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4 text-slate-200">Chargeback Cases</h2>
                <ChargebackFilters filters={filters} setFilters={setFilters} />
                <ChargebackCaseTable data={cases} basePath="/admin/chargebacks" />
            </div>
        </div>
    );
}