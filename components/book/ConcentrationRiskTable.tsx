import React from 'react';

export function ConcentrationRiskTable({ data }: { data: any }) {
    if (!data) return <div>Loading...</div>;
    return (
        <div className="bg-slate-900 p-6 rounded-lg shadow-xl border border-slate-800">
            <h3 className="text-lg font-medium text-slate-100 mb-4">Concentration Risk Table</h3>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-800">
                    <thead>
                        <tr>
                            <th className="px-6 py-3 bg-slate-800 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Metric</th>
                            <th className="px-6 py-3 bg-slate-800 text-left text-xs font-medium text-slate-400 uppercase tracking-wider">Value</th>
                        </tr>
                    </thead>
                    <tbody className="bg-slate-900 divide-y divide-slate-800">
                        {Array.isArray(data) ? data.map((row, i) => (
                            <tr key={i}>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">{row.name || row.carrier_name || row.organization_name || row.first_name + ' ' + row.last_name || row.cohort_month || 'Row ' + i}</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">{row.net_after_chargebacks_and_spend || row.active_in_force || 'N/A'}</td>
                            </tr>
                        )) : (
                            <tr>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-100">Total Data</td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-400">{JSON.stringify(data).substring(0, 50)}...</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
