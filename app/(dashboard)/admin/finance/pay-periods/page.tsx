"use client";

import React, { useState, useEffect } from 'react';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { StatusBadge } from '@/components/ui/status-badge';

export default function AdminPayPeriodsPage() {
    const [periods, setPeriods] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Form state
    const [periodType, setPeriodType] = useState('MONTHLY');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    useEffect(() => {
        fetchPeriods();
    }, []);

    async function fetchPeriods() {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/finance/pay-periods');
            const data = await res.json();
            if (data.ok) setPeriods(data.data);
            else setError(data.error?.message || 'Error fetching periods');
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        try {
            const res = await fetch('/api/admin/finance/pay-periods', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    period_type: periodType,
                    period_start_date: startDate,
                    period_end_date: endDate
                })
            });
            const data = await res.json();
            if (data.ok) {
                fetchPeriods();
            } else {
                alert('Error creating period: ' + data.error?.message);
            }
        } catch (e: any) {
            alert(e.message);
        }
    }

    async function handleAction(id: string, action: 'generate' | 'lock' | 'close') {
        if (!confirm(`Are you sure you want to ${action} this period?`)) return;
        try {
            const res = await fetch(`/api/admin/finance/pay-periods/${id}/${action}`, { method: 'POST' });
            const data = await res.json();
            if (data.ok) {
                alert(`Action ${action} completed successfully.`);
                fetchPeriods();
            } else {
                alert('Error: ' + data.error?.message);
            }
        } catch (e: any) {
            alert(e.message);
        }
    }

    if (loading) return <div className="p-8 text-slate-400">Loading pay periods...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <BreadcrumbBack href="/admin/payroll" label="Back to Payroll" />

            <div>
                <h1 className="text-2xl font-bold text-slate-100">Pay Periods</h1>
                <p className="text-sm text-slate-400 mt-1">Manage global payout periods, generate statements, and lock periods for final settlement.</p>
            </div>

            {error && <div className="p-4 bg-rose-950/40 border border-rose-800 text-rose-400 rounded-xl">{error}</div>}

            <div className="bg-slate-900 p-6 rounded-2xl shadow-xl border border-slate-800">
                <h2 className="text-base font-bold text-slate-200 border-b border-slate-800 pb-4 mb-4">Open New Pay Period</h2>
                <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-1">Type</label>
                        <select value={periodType} onChange={e => setPeriodType(e.target.value)} className="w-full text-sm p-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:ring-1 focus:ring-brand-navy focus:border-brand-navy">
                            <option value="WEEKLY">Weekly</option>
                            <option value="BIWEEKLY">Biweekly</option>
                            <option value="MONTHLY">Monthly</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-1">Start Date</label>
                        <input type="date" required value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full text-sm p-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:ring-1 focus:ring-brand-navy focus:border-brand-navy" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-400 mb-1">End Date</label>
                        <input type="date" required value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full text-sm p-2 bg-slate-800 border border-slate-700 rounded-lg text-slate-200 focus:ring-1 focus:ring-brand-navy focus:border-brand-navy" />
                    </div>
                    <div>
                        <button type="submit" className="w-full bg-brand-navy text-white text-sm font-medium py-2 px-4 rounded-lg hover:bg-brand-navy/90 transition-colors shadow-md">
                            Create Period
                        </button>
                    </div>
                </form>
            </div>

            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="overflow-hidden border border-slate-800 rounded-xl bg-slate-950/20">
                    <table className="min-w-full divide-y divide-slate-800">
                        <thead className="bg-slate-950/60">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Dates</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Type</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {periods.map(p => (
                                <tr key={p.id} className="hover:bg-slate-800/40 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-200">
                                        {new Date(p.period_start_date).toLocaleDateString()} - {new Date(p.period_end_date).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">{p.period_type}</td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <StatusBadge status={p.status} />
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-medium space-x-3">
                                        {p.status !== 'CLOSED' && p.status !== 'LOCKED' && (
                                            <>
                                                <button onClick={() => handleAction(p.id, 'generate')} className="text-emerald-400 hover:text-emerald-300 transition-colors">Generate</button>
                                                <button onClick={() => handleAction(p.id, 'lock')} className="text-amber-300 hover:text-amber-200 transition-colors">Lock</button>
                                            </>
                                        )}
                                        {p.status === 'LOCKED' && (
                                            <button onClick={() => handleAction(p.id, 'close')} className="text-brand-accent hover:underline">Close</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {periods.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="px-6 py-4 text-center text-sm text-slate-500">No pay periods found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
