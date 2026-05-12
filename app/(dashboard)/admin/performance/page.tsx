"use client";
import { useState, useEffect } from 'react';
import PerformanceOverviewCards from '@/components/performance/PerformanceOverviewCards';
import ProducerScorecardTable from '@/components/performance/ProducerScorecardTable';
import ManagerScorecardTable from '@/components/performance/ManagerScorecardTable';
import AgencyScorecardTable from '@/components/performance/AgencyScorecardTable';
import UnderperformanceQueueTable from '@/components/performance/UnderperformanceQueueTable';
import PerformanceFilters from '@/components/performance/PerformanceFilters';

export default function AdminPerformanceDashboard() {
    const [windowType, setWindowType] = useState('MTD');
    const [overview, setOverview] = useState(null);
    const [producers, setProducers] = useState([]);
    const [managers, setManagers] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [queue, setQueue] = useState([]);

    useEffect(() => {
        fetch(`/api/admin/performance/overview?window_type=${windowType}`).then(r => r.json()).then(d => setOverview(d.data));
        fetch(`/api/admin/performance/producers?window_type=${windowType}`).then(r => r.json()).then(d => setProducers(d.data || []));
        fetch(`/api/admin/performance/managers?window_type=${windowType}`).then(r => r.json()).then(d => setManagers(d.data || []));
        fetch(`/api/admin/performance/agencies?window_type=${windowType}`).then(r => r.json()).then(d => setAgencies(d.data || []));
        fetch(`/api/admin/performance/underperformance?window_type=${windowType}`).then(r => r.json()).then(d => setQueue(d.data || []));
    }, [windowType]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-4">Admin Performance Accountability</h1>
            <PerformanceFilters windowType={windowType} setWindowType={setWindowType} />
            <PerformanceOverviewCards data={overview} />
            
            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Underperformance Queue</h2>
                <UnderperformanceQueueTable queue={queue} basePath="/admin/performance" />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Agency Scorecards</h2>
                <AgencyScorecardTable agencies={agencies} />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Manager Scorecards</h2>
                <ManagerScorecardTable managers={managers} />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Producer Scorecards</h2>
                <ProducerScorecardTable producers={producers} basePath="/admin/performance" />
            </div>
        </div>
    );
}