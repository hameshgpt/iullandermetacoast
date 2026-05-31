"use client";

import React, { useState, useEffect } from 'react';

export default function AdminAgencyStatementsPage() {
    const [statements, setStatements] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStatements();
    }, []);

    async function fetchStatements() {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/finance/statements/agencies');
            const data = await res.json();
            if (data.ok) setStatements(data.data);
        } catch (e: any) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="p-8">Loading statements...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <h1 className="text-2xl font-bold text-slate-100">Agency Settlements</h1>
                <p className="text-sm text-slate-500 mt-1">Cross-organization view of agency settlement overrides.</p>
            </div>

            <div className="bg-slate-900 rounded-lg shadow-xl border border-slate-800 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-800">
                    <thead className="bg-slate-800">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Period</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Agency</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Gross</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Producer Payout</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Net Settlement</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase ml-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="bg-slate-900 divide-y divide-slate-800">
                        {statements.map(s => (
                            <tr key={s.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{new Date(s.period_end_date).toLocaleDateString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-brand-navy">{s.org_name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-300">${Number(s.gross_reconciled_commission).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-rose-400">-${Number(s.producer_payout_total).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-400">${Number(s.net_settlement_amount).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap ml-4">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-200">{s.status}</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
