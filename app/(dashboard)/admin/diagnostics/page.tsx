'use client';

import React, { useEffect, useState } from 'react';

export default function DiagnosticsPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetch('/api/admin/diagnostics/org-health')
            .then(res => res.json())
            .then(json => {
                if (json.ok) {
                    setData(json.data);
                } else {
                    setError(json.error?.message || 'Failed to load diagnostics');
                }
                setLoading(false);
            })
            .catch(e => {
                setError(e.message);
                setLoading(false);
            });
    }, []);

    if (loading) return <div className="p-8">Loading diagnostics...</div>;
    if (error) return <div className="p-8 text-red-500">Error: {error}</div>;

    const sections = [
        { title: 'Active Users Missing Primary Membership', key: 'missingPrimary' },
        { title: 'Organization ID Mismatches', key: 'orgMismatches' },
        { title: 'Cross-Org Reports-To Violations', key: 'crossOrgReports' },
        { title: 'Orphaned Policy Commissions', key: 'missingSnapshots' },
        { title: 'Overlapping Organization Rules', key: 'overlappingRules' },
        { title: 'Organizations Missing Contracts', key: 'missingContracts' },
        { title: 'Organizations Without Valid Rules', key: 'agentsWithoutRules' }
    ];

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <h1 className="text-3xl font-bold mb-8">System Health Diagnostics</h1>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {sections.map(sec => {
                    const items = data[sec.key] || [];
                    const isError = items.length > 0;
                    return (
                        <div key={sec.key} className={`p-6 rounded-xl border ${isError ? 'border-red-500 bg-red-50/10' : 'border-green-500 bg-green-50/10'}`}>
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-xl font-semibold">{sec.title}</h2>
                                <span className={`px-3 py-1 rounded-full text-sm font-bold ${isError ? 'bg-red-500 text-white' : 'bg-green-500 text-white'}`}>
                                    {items.length} {isError ? 'Issues' : 'OK'}
                                </span>
                            </div>
                            
                            {isError && (
                                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                                    <table className="w-full text-left text-sm border-collapse">
                                        <thead>
                                            <tr className="border-b border-gray-700">
                                                {Object.keys(items[0]).map(k => (
                                                    <th key={k} className="p-2 text-gray-400">{k}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {items.map((item: any, i: number) => (
                                                <tr key={i} className="border-b border-gray-800">
                                                    {Object.values(item).map((v: any, j: number) => (
                                                        <td key={j} className="p-2">{String(v)}</td>
                                                    ))}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
