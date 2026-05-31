'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';

export default function AgencyCompReviewPage() {
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    
    useEffect(() => {
        fetchQueue();
    }, []);

    async function fetchQueue() {
        try {
            const res = await fetch('/api/agency/comp-review');
            if (!res.ok) throw new Error('Failed to fetch review queue');
            const data = await res.json();
            setItems(data.items || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="p-8 text-slate-500">Loading queue...</div>;

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader 
                title="Compensation Review Queue"
                subtitle="Review and resolve commission exceptions for your agency."
            />

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
                <table className="w-full text-sm text-left align-middle border-collapse">
                    <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-500 font-medium tracking-wide text-[12px]">
                        <tr>
                            <th className="px-6 py-3.5 whitespace-nowrap">Agent / Client</th>
                            <th className="px-6 py-3.5 whitespace-nowrap">Carrier / Product</th>
                            <th className="px-6 py-3.5 whitespace-nowrap text-right">Premium</th>
                            <th className="px-6 py-3.5 whitespace-nowrap">Reason</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                        {items.map(item => (
                            <tr key={item.id} className="hover:bg-slate-800/40">
                                <td className="px-6 py-4">
                                    <div className="font-medium text-slate-200">{item.agent_name}</div>
                                    <div className="text-[12px] text-slate-400">Client: {item.client_name}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <div className="font-medium text-slate-200">{item.carrier_name}</div>
                                    <div className="text-[12px] text-slate-400">{item.product_type}</div>
                                </td>
                                <td className="px-6 py-4 text-right font-mono font-medium text-slate-200">
                                    ${parseFloat(item.annual_premium).toFixed(2)}
                                </td>
                                <td className="px-6 py-4">
                                    <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                                        {item.review_reason}
                                    </span>
                                </td>
                            </tr>
                        ))}
                        {items.length === 0 && (
                            <tr>
                                <td colSpan={4} className="px-6 py-8 text-center text-slate-500">Queue is empty.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            
            <div className="mt-4 p-4 bg-blue-50 text-blue-700 text-sm rounded-lg">
                <strong>How to resolve:</strong> Review items often appear when an agent is missing an active payout rule. Head to the <a href="/agency/compensation" className="underline font-medium">Internal Compensation</a> page to add or fix the rules, and Meta Coast will automatically recalculate.
            </div>
        </div>
    );
}
