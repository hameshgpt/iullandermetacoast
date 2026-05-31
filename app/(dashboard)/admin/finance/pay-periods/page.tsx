"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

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

    if (loading) return <div className="p-8">Loading pay periods...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <div className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                    <Link href="/admin/payroll" className="text-brand-accent hover:underline">Payroll</Link>
                    <span>/</span>
                    <span className="text-slate-700">Pay Periods</span>
                </div>
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Pay Periods</h1>
                        <p className="text-sm text-slate-500 mt-1">Manage global payout periods, generate statements, and lock periods for final settlement.</p>
                    </div>
                    <Link
                        href="/admin/payroll"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition-colors"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Payroll
                    </Link>
                </div>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md">{error}</div>}

            <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
                <h2 className="text-lg font-semibold text-slate-800 mb-4">Open New Pay Period</h2>
                <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                        <select value={periodType} onChange={e => setPeriodType(e.target.value)} className="w-full text-sm p-2 border border-slate-200 rounded-md focus:ring-1 focus:ring-brand-navy">
                            <option value="WEEKLY">Weekly</option>
                            <option value="BIWEEKLY">Biweekly</option>
                            <option value="MONTHLY">Monthly</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Start Date</label>
                        <input type="date" required value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full text-sm p-2 border border-slate-200 rounded-md focus:ring-1 focus:ring-brand-navy" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">End Date</label>
                        <input type="date" required value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full text-sm p-2 border border-slate-200 rounded-md focus:ring-1 focus:ring-brand-navy" />
                    </div>
                    <div>
                        <button type="submit" className="w-full bg-brand-navy text-white text-sm font-medium py-2 px-4 rounded-md hover:bg-slate-800 transition-colors">
                            Create Period
                        </button>
                    </div>
                </form>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Dates</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Type</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {periods.map(p => (
                            <tr key={p.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                                    {new Date(p.period_start_date).toLocaleDateString()} - {new Date(p.period_end_date).toLocaleDateString()}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{p.period_type}</td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                        p.status === 'CLOSED' ? 'bg-slate-100 text-slate-800' :
                                        p.status === 'LOCKED' ? 'bg-amber-100 text-amber-800' :
                                        p.status === 'OPEN' ? 'bg-emerald-100 text-emerald-800' :
                                        'bg-blue-100 text-blue-800'
                                    }`}>
                                        {p.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-medium space-x-3">
                                    {p.status !== 'CLOSED' && p.status !== 'LOCKED' && (
                                        <>
                                            <button onClick={() => handleAction(p.id, 'generate')} className="text-emerald-600 hover:text-emerald-900">Generate</button>
                                            <button onClick={() => handleAction(p.id, 'lock')} className="text-amber-600 hover:text-amber-900">Lock</button>
                                        </>
                                    )}
                                    {p.status === 'LOCKED' && (
                                        <button onClick={() => handleAction(p.id, 'close')} className="text-brand-navy hover:underline">Close</button>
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
    );
}
