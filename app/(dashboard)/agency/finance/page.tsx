"use client";

import React, { useState, useEffect } from 'react';

export default function AgencyFinancePage() {
    const [statements, setStatements] = useState<any[]>([]);
    const [producerStatements, setProducerStatements] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
    }, []);

    async function fetchData() {
        setLoading(true);
        try {
            const [agRes, prRes] = await Promise.all([
                fetch('/api/agency/finance/statements/agency'),
                fetch('/api/agency/finance/statements/producers')
            ]);
            const agData = await agRes.json();
            const prData = await prRes.json();
            if (agData.ok) setStatements(agData.data);
            if (prData.ok) setProducerStatements(prData.data);
        } catch (e: any) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }

    if (loading) return <div className="p-8">Loading finance dashboard...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-12">
            <div>
                <h1 className="text-2xl font-bold text-slate-100">Agency Finance</h1>
                <p className="text-sm text-slate-400 mt-1">Review your agency settlements and downline producer payouts.</p>
            </div>

            <div className="space-y-4">
                <h2 className="text-xl font-semibold text-slate-200">Agency Settlements</h2>
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                    <table className="min-w-full divide-y divide-slate-800">
                        <thead className="bg-slate-950/60">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Period</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Gross Rec.</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Producer Payout</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Net Settlement</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase ml-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="bg-slate-900 divide-y divide-slate-800">
                            {statements.map(s => (
                                <tr key={s.id}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{new Date(s.period_end_date).toLocaleDateString()}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-300">${Number(s.gross_reconciled_commission).toFixed(2)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-red-600">-${Number(s.producer_payout_total).toFixed(2)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-700">${Number(s.net_settlement_amount).toFixed(2)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap ml-4">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-800 text-slate-200">{s.status}</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="space-y-4">
                <h2 className="text-xl font-semibold text-slate-200">Producer Statements (Downline)</h2>
                <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                    <table className="min-w-full divide-y divide-slate-800">
                        <thead className="bg-slate-950/60">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Period</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Agent</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Gross</th>
                                <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Net Payable</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase ml-4">Status</th>
                            </tr>
                        </thead>
                        <tbody className="bg-slate-900 divide-y divide-slate-800">
                            {producerStatements.map(s => (
                                <tr key={s.id}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{new Date(s.period_end_date).toLocaleDateString()}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-brand-navy">{s.first_name} {s.last_name}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-300">${Number(s.gross_confirmed_commission).toFixed(2)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-700">${Number(s.net_payable).toFixed(2)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap ml-4">
                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-800 text-slate-200">{s.status}</span>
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
