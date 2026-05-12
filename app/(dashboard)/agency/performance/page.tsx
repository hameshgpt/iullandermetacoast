"use client";
import { useState, useEffect } from 'react';
import PerformanceOverviewCards from '@/components/performance/PerformanceOverviewCards';
import ProducerScorecardTable from '@/components/performance/ProducerScorecardTable';
import ManagerScorecardTable from '@/components/performance/ManagerScorecardTable';
import UnderperformanceQueueTable from '@/components/performance/UnderperformanceQueueTable';
import PerformanceFilters from '@/components/performance/PerformanceFilters';

export default function AgencyPerformanceDashboard() {
    const [windowType, setWindowType] = useState('MTD');
    const [overview, setOverview] = useState(null);
    const [producers, setProducers] = useState([]);
    const [managers, setManagers] = useState([]);
    const [queue, setQueue] = useState([]);

    useEffect(() => {
        fetch(`/api/agency/performance/overview?window_type=${windowType}`).then(r => r.json()).then(d => setOverview(d.data));
        fetch(`/api/agency/performance/producers?window_type=${windowType}`).then(r => r.json()).then(d => setProducers(d.data || []));
        fetch(`/api/agency/performance/managers?window_type=${windowType}`).then(r => r.json()).then(d => setManagers(d.data || []));
        fetch(`/api/agency/performance/underperformance?window_type=${windowType}`).then(r => r.json()).then(d => setQueue(d.data || []));
    }, [windowType]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-4">Agency Performance Scorecards</h1>
            <PerformanceFilters windowType={windowType} setWindowType={setWindowType} />
            <PerformanceOverviewCards data={overview} />
            
            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2 text-red-600">Underperformance Queue</h2>
                <UnderperformanceQueueTable queue={queue} basePath="/agency/performance" />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Team Managers</h2>
                <ManagerScorecardTable managers={managers} />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Team Producers</h2>
                <ProducerScorecardTable producers={producers} basePath="/agency/performance" />
            </div>
        </div>
    );
}