import Link from 'next/link';

export function ManagerChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-slate-900 rounded-2xl shadow-xl mt-4 overflow-hidden border border-slate-800">
            <table className="w-full border-collapse text-sm">
                <thead className="bg-slate-950/60">
                    <tr>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Manager</th>
                        <th className="p-2 border-b border-slate-800 text-right text-slate-300 font-medium">Cases</th>
                        <th className="p-2 border-b border-slate-800 text-right text-slate-300 font-medium">Reversals</th>
                        <th className="p-2 border-b border-slate-800 text-right text-slate-300 font-medium">Recovered</th>
                        <th className="p-2 border-b border-slate-800 text-right text-slate-300 font-medium">Outstanding</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                    {data.map(d => (
                        <tr key={d.grouping_id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="p-2 text-slate-200">{d.grouping_name}</td>
                            <td className="p-2 text-right text-slate-300">{d.chargeback_case_count}</td>
                            <td className="p-2 text-right text-rose-400 font-mono">\${Number(d.total_reversal_amount).toFixed(2)}</td>
                            <td className="p-2 text-right text-emerald-400 font-mono">\${Number(d.total_recovered_amount).toFixed(2)}</td>
                            <td className="p-2 text-right font-bold text-slate-100 font-mono">\${Number(d.outstanding_chargeback_amount).toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}