
export function ChargebackEntryTable({ data }: { data: any[] }) {
    return (
        <div className="bg-slate-900 rounded-2xl shadow-xl mt-4 overflow-hidden border border-slate-800">
            <table className="w-full border-collapse text-sm">
                <thead className="bg-slate-950/60">
                    <tr>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Effective Date</th>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Type</th>
                        <th className="p-2 border-b border-slate-800 text-right text-slate-300 font-medium">Amount</th>
                        <th className="p-2 border-b border-slate-800 text-left text-slate-300 font-medium">Note</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                    {data.map(d => (
                        <tr key={d.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="p-2 text-slate-300">{new Date(d.effective_at).toLocaleDateString()}</td>
                            <td className="p-2 font-semibold text-slate-200">{d.entry_type}</td>
                            <td className="p-2 text-right text-slate-100 font-mono font-medium">${Number(d.amount).toFixed(2)}</td>
                            <td className="p-2 text-slate-400">{d.note}</td>
                        </tr>
                    ))}
                    {data.length === 0 && <tr><td colSpan={4} className="p-4 text-center text-slate-400">No entries</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
