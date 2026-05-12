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
                <h1 className="text-2xl font-bold text-slate-900">My Statements</h1>
                <p className="text-sm text-slate-500 mt-1">Review your commission payouts and statement history.</p>
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Period</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Gross Commission</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Adjustments</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Net Payable</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase ml-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {statements.map(s => (
                            <tr key={s.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{new Date(s.period_end_date).toLocaleDateString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-700">${Number(s.gross_confirmed_commission).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-red-600">${Number(s.adjustments_total).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-700">${Number(s.net_payable).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap ml-4">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                        s.status === 'PAID' ? 'bg-emerald-100 text-emerald-800' :
                                        s.status === 'FINALIZED' ? 'bg-blue-100 text-blue-800' :
                                        'bg-slate-100 text-slate-800'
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
