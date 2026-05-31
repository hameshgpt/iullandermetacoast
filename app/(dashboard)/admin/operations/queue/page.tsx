'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { CaseDetailDrawer } from '@/components/operations/CaseDetailDrawer';

export default function OperationsQueuePage() {
    const [metrics, setMetrics] = useState<any>(null);
    const [cases, setCases] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [activeTab, setActiveTab] = useState('issued_not_placed');
    const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
    const [selectedCommissionId, setSelectedCommissionId] = useState<string | null>(null);

    useEffect(() => {
        fetchMetrics();
    }, []);

    useEffect(() => {
        fetchCases(activeTab);
    }, [activeTab]);

    async function fetchMetrics() {
        try {
            const res = await fetch('/api/operations/queue/metrics');
            const data = await res.json();
            if (res.ok) setMetrics(data.data);
        } catch (err) {
            console.error(err);
        }
    }

    async function fetchCases(tab: string) {
        setLoading(true);
        setError('');
        try {
            const res = await fetch(`/api/operations/cases?tab=${tab}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to fetch cases');
            setCases(data.data.cases);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    const tabs = [
        { id: 'issued_not_placed', label: 'Issued Not Placed', count: metrics?.issued_not_placed },
        { id: 'placed_not_confirmed', label: 'Placed Not Confirmed', count: metrics?.placed_not_confirmed },
        { id: 'discrepancies', label: 'Discrepancies', count: metrics?.discrepancies },
        { id: 'stale_cases', label: 'Stale Underwriting', count: metrics?.stale_cases },
    ];

    return (
        <div className="w-full relative space-y-6 pb-20">
            <EntityHeader 
                title="Back-Office Operations Queue"
                subtitle="Manage manual case lifecycle, placement, payment confirmations, and discrepancies."
            />

            <div className="flex space-x-4 border-b border-slate-800">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setActiveTab(t.id)}
                        className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                            activeTab === t.id 
                                ? 'border-brand-navy text-brand-navy' 
                                : 'border-transparent text-slate-500 hover:text-slate-300 hover:border-slate-700'
                        }`}
                    >
                        {t.label} 
                        {t.count !== undefined && (
                            <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                                {t.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {error && <div className="p-4 bg-rose-900/30 text-rose-400 rounded-md border border-rose-800/50 text-sm">{error}</div>}

            <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading queue...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Case ID / Product</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Agent / Org</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Premium</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {cases.map(c => (
                                <tr key={c.application_id} className="hover:bg-slate-800/40/50">
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-slate-200">{c.product_type}</div>
                                        <div className="text-xs text-slate-400 font-mono mt-1">{c.application_id.substring(0,8)}...</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-slate-300">{c.agent_id.substring(0,8)}...</div>
                                        <div className="text-xs text-slate-500 mt-1">{c.organization_id.substring(0,8)}...</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center rounded-md bg-brand-neutral/10 px-2 py-1 text-xs font-medium text-slate-300 ring-1 ring-inset ring-slate-500/10">
                                            {c.status}
                                        </span>
                                        {c.reconciliation_status && c.reconciliation_status !== 'PENDING' && (
                                            <span className="ml-2 inline-flex items-center rounded-md bg-amber-900/30 px-2 py-1 text-xs font-medium text-amber-300 ring-1 ring-inset ring-amber-600/20">
                                                {c.reconciliation_status}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-slate-600 font-medium">
                                        ${Number(c.annual_premium).toFixed(2)}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button 
                                            onClick={() => {
                                                setSelectedCaseId(c.application_id);
                                                setSelectedCommissionId(c.policy_commission_id || null);
                                            }}
                                            className="text-xs font-medium text-brand-navy hover:underline"
                                        >
                                            Review Case
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {cases.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-slate-400">No cases in this queue.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {selectedCaseId && (
                <CaseDetailDrawer 
                    applicationId={selectedCaseId} 
                    commissionId={selectedCommissionId}
                    onClose={() => { setSelectedCaseId(null); setSelectedCommissionId(null); fetchCases(activeTab); fetchMetrics(); }} 
                />
            )}
        </div>
    );
}
