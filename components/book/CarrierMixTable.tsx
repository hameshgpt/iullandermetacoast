import React from 'react';
import { formatCurrency, formatPercent } from '@/lib/utils/format';

export function CarrierMixTable({ data }: { data: any[] }) {
    if (!data || data.length === 0) return null;
    return (
        <div className="bg-slate-900 p-6 rounded-lg shadow-xl border border-slate-800">
            <h3 className="text-lg font-medium text-slate-100 mb-4">Carrier Mix</h3>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-800">
                    <thead>
                        <tr>
                            <th className="px-6 py-3 bg-slate-800 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Carrier</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Active In Force</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">AP Total</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Gross Comm.</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Net (After CB)</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">Persistency 30/60/90</th>
                            <th className="px-6 py-3 bg-slate-800 text-right text-xs font-medium text-slate-400 uppercase tracking-wider">CB Reversal Rate</th>
                        </tr>
                    </thead>
                    <tbody className="bg-slate-900 divide-y divide-slate-800">
                        {data.map((row, i) => (
                            <tr key={i}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{row.carrier_name || 'Unknown Carrier'}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{row.active_in_force || 0}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{formatCurrency(row.annual_premium_total)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{formatCurrency(row.gross_commission)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{formatCurrency(row.net_after_chargebacks)}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">
                                    {formatPercent(row.persistency_30)} / {formatPercent(row.persistency_60)} / {formatPercent(row.persistency_90)}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100 text-right">{formatPercent(row.chargeback_reversal_rate)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
