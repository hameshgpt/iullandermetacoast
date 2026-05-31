import React from 'react';
import { formatCurrency, formatPercent } from '@/lib/utils/format';
import { format } from 'date-fns';

export function CohortSurvivorshipTable({ data }: { data: any[] }) {
    if (!data || data.length === 0) return null;
    return (
        <div className="bg-slate-900 p-6 rounded-lg shadow-xl border border-slate-800">
            <h3 className="text-lg font-medium text-slate-100 mb-4">Cohort Survivorship</h3>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-800">
                    <thead>
                        <tr>
                            <th className="px-6 py-3 bg-slate-800 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Cohort</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Issued</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Placed</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Active In Force</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Net (After CB)</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Persistency 30/60/90</th>
                        </tr>
                    </thead>
                    <tbody className="bg-slate-900 divide-y divide-slate-800">
                        {data.map((row, i) => {
                            const dateStr = row.cohort_month ? format(new Date(row.cohort_month), 'MMM yyyy') : 'Unknown';
                            return (
                                <tr key={i}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{dateStr}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{row.issued_policies || 0}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{row.placed_policies || 0}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{row.active_in_force || 0}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{formatCurrency(row.net_after_chargebacks)}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">
                                        {formatPercent(row.persistency_30)} / {formatPercent(row.persistency_60)} / {formatPercent(row.persistency_90)}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

