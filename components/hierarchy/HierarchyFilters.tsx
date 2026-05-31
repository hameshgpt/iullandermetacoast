'use client';
import { useState, useEffect } from 'react';

export function HierarchyFilters({ onFilterChange }: { onFilterChange: (filters: any) => void }) {
    const [period, setPeriod] = useState('');
    const [carrierId, setCarrierId] = useState('');
    const [agentId, setAgentId] = useState('');

    const applyFilters = () => {
        const filters: any = {};
        
        const tz = new Date().toLocaleString("en-US", {timeZone: "America/New_York"});
        const now = new Date(tz);
        
        if (period === '30D') {
            const dateFrom = new Date(now);
            dateFrom.setDate(dateFrom.getDate() - 30);
            filters.issue_date_from = dateFrom.toISOString().split('T')[0];
            filters.issue_date_to = now.toISOString().split('T')[0];
        } else if (period === '90D') {
            const dateFrom = new Date(now);
            dateFrom.setDate(dateFrom.getDate() - 90);
            filters.issue_date_from = dateFrom.toISOString().split('T')[0];
            filters.issue_date_to = now.toISOString().split('T')[0];
        } else if (period === 'YTD') {
            const dateFrom = new Date(now.getFullYear(), 0, 1);
            filters.issue_date_from = dateFrom.toISOString().split('T')[0];
            filters.issue_date_to = now.toISOString().split('T')[0];
        }

        if (carrierId) filters.carrier_id = carrierId;
        if (agentId) filters.agent_id = agentId;

        onFilterChange(filters);
    };

    return (
        <div className="flex space-x-4 mb-8 bg-slate-900 p-4 border rounded-xl shadow-xl">
            <select className="border p-2 rounded-md bg-slate-900 text-sm" value={period} onChange={e => setPeriod(e.target.value)}>
                <option value="">All Time</option>
                <option value="30D">Last 30 Days</option>
                <option value="90D">Last 90 Days</option>
                <option value="YTD">Year to Date</option>
            </select>
            <select className="border p-2 rounded-md bg-slate-900 text-sm" value={carrierId} onChange={e => setCarrierId(e.target.value)}>
                <option value="">All Carriers</option>
                <option value="TEST">Test Carrier</option>
            </select>
            <button onClick={applyFilters} className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-blue-700">Apply Filters</button>
        </div>
    );
}
