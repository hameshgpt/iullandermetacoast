"use client";
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import ProducerScorecardDetail from '@/components/performance/ProducerScorecardDetail';
import PerformanceFilters from '@/components/performance/PerformanceFilters';

export default function AgencyProducerDetail() {
    const params = useParams();
    const [windowType, setWindowType] = useState('MTD');
    const [producer, setProducer] = useState(null);

    useEffect(() => {
        fetch(`/api/agency/performance/producers/${params.id}?window_type=${windowType}`)
            .then(r => r.json())
            .then(d => setProducer(d.data));
    }, [params.id, windowType]);

    return (
        <div className="p-6 max-w-4xl">
            <PerformanceFilters windowType={windowType} setWindowType={setWindowType} />
            <ProducerScorecardDetail producer={producer} />
        </div>
    );
}