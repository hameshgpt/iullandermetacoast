"use client";

import React, { useState, useEffect } from 'react';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { StatusBadge } from '@/components/ui/status-badge';

export default function AdminProducerStatementsPage() {
    const [statements, setStatements] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStatements();
    }, []);

    async function fetchStatements() {
        setLoading(true);
        try {
            const res = await fetch('/api/admin/finance/statements/producers');
            const data = await res.json();
            if (data.ok) setStatements(data.data);
        } catch (e: any) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="p-8 text-slate-400">Loading statements...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <BreadcrumbBack href="/admin/payroll" label="Back to Payroll" />

            <div>
                <h1 className="text-2xl font-bold text-slate-100">Producer Statements</h1>
                <p className="text-sm text-slate-400 mt-1">Cross-organization view of all producer statements.</p>
            </div>

            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="overflow-hidden border border-slate-800 rounded-xl bg-slate-950/20">
                    <table className="min-w-full divide-y divide-slate-800">
                        <thead className="bg-slate-950/60">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Period</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Agent</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Agency</th>
                                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Gross</th>
                                <th className="px-6 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Net Payable</th>
                                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {statements.map(s => (
                                <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-300">{new Date(s.period_end_date).toLocaleDateString()}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-200">{s.first_name} {s.last_name}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">{s.org_name}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-300 font-mono">${Number(s.gross_confirmed_commission).toFixed(2)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-400 font-mono">${Number(s.net_payable).toFixed(2)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <StatusBadge status={s.status} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
