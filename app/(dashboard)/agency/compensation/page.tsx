'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { exportToCsv } from '@/lib/utils/export';

export default function AgencyCompensationPage() {
    const [rules, setRules] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetchRules();
    }, []);

    async function fetchRules() {
        setLoading(true);
        try {
            const res = await fetch('/api/agency/compensation');
            if (!res.ok) throw new Error('Failed to fetch comp rules');
            const data = await res.json();
            setRules(data.data?.rules || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    const handleExport = () => {
        exportToCsv('agency_comp_rules.csv', rules);
    };

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader 
                title="Agency Compensation Rules"
                subtitle="View the active compensation rules configured for your team members."
            />

            <div className="flex justify-between items-center mb-4">
                <button 
                    onClick={handleExport}
                    className="px-4 py-2 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-md shadow-sm hover:bg-slate-50 transition-colors"
                >
                    Export to CSV
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading rules...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Agent Name</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Carrier</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Product</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Payout %</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {rules.map(rule => (
                                <tr key={rule.id} className="hover:bg-slate-50/50">
                                    <td className="px-6 py-4 font-medium text-slate-800">
                                        {rule.first_name} {rule.last_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">{rule.carrier_name}</td>
                                    <td className="px-6 py-4 text-slate-500">{rule.product_type}</td>
                                    <td className="px-6 py-4 text-right font-mono font-medium text-brand-navy">
                                        {rule.payout_percent}%
                                    </td>
                                    <td className="px-6 py-4">
                                        {(!rule.effective_end_date || new Date(rule.effective_end_date) > new Date()) ? (
                                            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                                                Active
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-600/20">
                                                Expired
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {rules.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-slate-400">No compensation rules configured.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
