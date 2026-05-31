"use client";

import React, { useState, useEffect } from 'react';

export default function AgentStatementsPage() {
    const [statements, setStatements] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStatements();
    }, []);

    async function fetchStatements() {
        setLoading(true);
        try {
            const res = await fetch('/api/agent/finance/statements');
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
                <h1 className="text-2xl font-bold text-slate-100">My Statements</h1>
                <p className="text-sm text-slate-400 mt-1">Review your commission payouts and statement history.</p>
            </div>

            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-800">
                    <thead className="bg-slate-950/60">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase">Period</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Gross Commission</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Adjustments</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-400 uppercase">Net Payable</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-400 uppercase ml-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="bg-slate-900 divide-y divide-slate-800">
                        {statements.map(s => (
                            <tr key={s.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-100">{new Date(s.period_end_date).toLocaleDateString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-300">${Number(s.gross_confirmed_commission).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-red-600">${Number(s.adjustments_total).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-700">${Number(s.net_payable).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap ml-4">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                        s.status === 'PAID' ? 'bg-emerald-100 text-emerald-800' :
                                        s.status === 'FINALIZED' ? 'bg-blue-100 text-blue-800' :
                                        'bg-slate-800 text-slate-200'
                                    }`}>
                                        {s.status}
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
