"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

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

    if (loading) return <div className="p-8">Loading statements...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <div className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                    <Link href="/admin/payroll" className="text-brand-accent hover:underline">Payroll</Link>
                    <span>/</span>
                    <span className="text-slate-700">Producer Statements</span>
                </div>
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold text-slate-900">Producer Statements</h1>
                        <p className="text-sm text-slate-500 mt-1">Cross-organization view of all producer statements.</p>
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

            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Period</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Agent</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Agency</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Gross</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Net Payable</th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase ml-4">Status</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {statements.map(s => (
                            <tr key={s.id}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{new Date(s.period_end_date).toLocaleDateString()}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-brand-navy">{s.first_name} {s.last_name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{s.org_name}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-slate-700">${Number(s.gross_confirmed_commission).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-bold text-emerald-700">${Number(s.net_payable).toFixed(2)}</td>
                                <td className="px-6 py-4 whitespace-nowrap ml-4">
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-800">{s.status}</span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
