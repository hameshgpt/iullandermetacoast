'use client';

import React, { useState, useEffect } from 'react';
import { Phone, Users, Landmark, Target, Award, RefreshCw, Layers, Calendar, HelpCircle } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';

export default function CallPerformancePage() {
    const [period, setPeriod] = useState<string>('all');
    const [groupBy, setGroupBy] = useState<string>('agent');
    const [summary, setSummary] = useState<any>(null);
    const [rows, setRows] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        fetchPerformanceData();
    }, [period, groupBy]);

    const fetchPerformanceData = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/admin/call-performance?period=${period}&groupBy=${groupBy}`);
            const data = await res.json();
            if (data.ok) {
                setSummary(data.data.summary);
                setRows(data.data.rows);
            } else {
                toast.error(data.error || 'Failed to fetch call performance metrics.');
            }
        } catch (e: any) {
            toast.error(e.message || 'Error executing API request.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-8 max-w-7xl mx-auto">
            <Toaster position="top-right" />

            {/* Dashboard Control Bar */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <span className="p-2 bg-brand-navy/20 border border-brand-navy/30 rounded-lg text-brand-navy">
                        <Layers className="w-5 h-5" />
                    </span>
                    <div>
                        <h2 className="text-sm font-bold text-slate-200">Call Performance Analytics</h2>
                        <p className="text-slate-500 text-xs mt-0.5">Attribute multi-org dialer sessions and spent assets over direct vs downline deals.</p>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                    {/* Period Selector */}
                    <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs">
                        <span className="px-2 text-slate-500 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            Period:
                        </span>
                        {['today', 'week', 'month', 'all'].map((p) => (
                            <button
                                key={p}
                                onClick={() => setPeriod(p)}
                                className={`px-3 py-1.5 rounded-md font-semibold capitalize transition-all ${period === p ? 'bg-brand-navy text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
                            >
                                {p}
                            </button>
                        ))}
                    </div>

                    {/* Group By Selector */}
                    <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-1 text-xs">
                        <span className="px-2 text-slate-500 flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            Group:
                        </span>
                        {[
                            { id: 'agent', label: 'Agent' },
                            { id: 'carrier', label: 'Carrier' },
                            { id: 'did', label: 'DID' },
                            { id: 'agency', label: 'Agency' }
                        ].map((g) => (
                            <button
                                key={g.id}
                                onClick={() => setGroupBy(g.id)}
                                className={`px-3 py-1.5 rounded-md font-semibold transition-all ${groupBy === g.id ? 'bg-brand-navy text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
                            >
                                {g.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Stat Cards - Enforced Org-wide rollup totals */}
            {summary && (
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-all">
                        <div className="absolute top-0 right-0 p-4 opacity-5 text-slate-400">
                            <Landmark className="w-16 h-16" />
                        </div>
                        <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Total Allocated Spend</p>
                        <p className="text-2xl font-bold text-slate-100 mt-2">${summary.total_spend?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                        <span className="text-[10px] text-slate-500 mt-1 block">From campaign allocations</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-all">
                        <div className="absolute top-0 right-0 p-4 opacity-5 text-slate-400">
                            <Phone className="w-16 h-16" />
                        </div>
                        <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Qualified Unique Calls</p>
                        <p className="text-2xl font-bold text-slate-100 mt-2">{summary.qualified_calls?.toLocaleString()}</p>
                        <span className="text-[10px] text-slate-500 mt-1 block">{summary.total_calls?.toLocaleString()} total calls tracked</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-all">
                        <div className="absolute top-0 right-0 p-4 opacity-5 text-slate-400">
                            <Target className="w-16 h-16" />
                        </div>
                        <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">CPA (Paid-Call Attribution)</p>
                        <p className="text-2xl font-bold text-slate-100 mt-2">${summary.blended_cpa?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                        <span className="text-[10px] text-slate-500 mt-1 block">Spend / Attribution Deals</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-all">
                        <div className="absolute top-0 right-0 p-4 opacity-5 text-slate-400">
                            <Award className="w-16 h-16" />
                        </div>
                        <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Total Written AP</p>
                        <p className="text-2xl font-bold text-emerald-400 mt-2">${summary.total_written_premium?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                        <span className="text-[10px] text-slate-500 mt-1 block">From submitted/approved</span>
                    </div>

                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl relative overflow-hidden group hover:border-slate-700 transition-all">
                        <div className="absolute top-0 right-0 p-4 opacity-5 text-slate-400">
                            <Target className="w-16 h-16" />
                        </div>
                        <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Close Rate</p>
                        <p className="text-2xl font-bold text-slate-100 mt-2">{(summary.close_rate * 100).toFixed(1)}%</p>
                        <span className="text-[10px] text-slate-500 mt-1 block">{summary.total_sold_deals?.toLocaleString()} deals closed</span>
                    </div>
                </div>
            )}

            {/* Performance Main Table Group */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
                    <h3 className="text-base font-bold text-slate-200 capitalize">Performance Rollup by {groupBy}</h3>
                    {loading && <RefreshCw className="w-4 h-4 text-brand-navy animate-spin" />}
                </div>

                <div className="overflow-hidden border border-slate-800 rounded-xl bg-slate-950/20">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400">
                                    <th className="p-4">Entity</th>
                                    {groupBy === 'did' && <th className="p-4">DID Details</th>}
                                    <th className="p-4 text-right">Mapped Spend</th>
                                    <th className="p-4 text-right">Raw Legs</th>
                                    <th className="p-4 text-right">Qualified Calls</th>
                                    <th className="p-4 text-right">Deals Closed</th>
                                    <th className="p-4 text-right">Written Premium</th>
                                    <th className="p-4 text-right">CPA (Paid-Call Attribution)</th>
                                    <th className="p-4 text-right">Close Rate</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800 text-slate-300">
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={groupBy === 'did' ? 9 : 8} className="p-8 text-center text-slate-500 text-sm">
                                            No call logs or campaign allocations found for this filter criteria.
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map((row: any, i: number) => (
                                        <tr key={i} className="hover:bg-slate-900/40">
                                            <td className="p-4 font-semibold text-slate-200">{row.group_name}</td>
                                            {groupBy === 'did' && (
                                                <td className="p-4">
                                                    <div className="font-semibold text-slate-300">{row.carrier_name}</div>
                                                    <div className="text-[10px] text-slate-500 mt-0.5">{row.did_label}</div>
                                                </td>
                                            )}
                                            <td className="p-4 text-right font-mono">${row.spend?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            <td className="p-4 text-right">{row.raw_calls || row.unique_calls}</td>
                                            <td className="p-4 text-right font-semibold text-slate-200">{row.qualified_calls}</td>
                                            <td className="p-4 text-right text-emerald-400 font-semibold">{row.deals}</td>
                                            <td className="p-4 text-right font-mono text-emerald-300 font-semibold">${row.ap?.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                            <td className="p-4 text-right font-mono text-amber-300 font-semibold">
                                                {row.cpa > 0 ? `$${row.cpa.toFixed(2)}` : '—'}
                                            </td>
                                            <td className="p-4 text-right font-semibold text-slate-200">{(row.close_rate * 100).toFixed(1)}%</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
