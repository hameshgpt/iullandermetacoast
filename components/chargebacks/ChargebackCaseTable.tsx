
import Link from 'next/link';
export function ChargebackCaseTable({ data, basePath }: { data: any[], basePath: string }) {
    return (
        <div className="bg-slate-900 rounded-2xl shadow-xl mt-4 overflow-hidden border border-slate-800">
            <table className="w-full border-collapse text-sm">
                <thead className="bg-slate-950/60">
                    <tr>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Opened At</th>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Agent</th>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Reason</th>
                        <th className="p-2 border-b border-slate-800 text-right text-slate-300 font-medium">Outstanding</th>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Status</th>
                        <th className="p-2 border-b border-slate-800 text-center text-slate-300 font-medium">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                    {data.map(d => (
                        <tr key={d.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="p-2 text-slate-300">{new Date(d.created_at).toLocaleDateString()}</td>
                            <td className="p-2 text-slate-200">{d.agent_name}</td>
                            <td className="p-2 text-slate-300">{d.reason}</td>
                            <td className="p-2 text-right text-slate-100 font-mono font-medium">${Number(d.outstanding_amount).toFixed(2)}</td>
                            <td className="p-2">
                                <span className="px-2 py-1 bg-slate-800 border border-slate-700 rounded text-xs text-slate-300 font-medium">{d.status}</span>
                            </td>
                            <td className="p-2 text-center">
                                <Link href={`${basePath}/${d.id}`} className="text-brand-accent hover:text-brand-accent/80 font-medium hover:underline">View</Link>
                            </td>
                        </tr>
                    ))}
                    {data.length === 0 && <tr><td colSpan={6} className="p-4 text-center text-slate-400">No cases found</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
