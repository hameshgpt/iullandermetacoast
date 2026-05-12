
export function ChargebackEntryTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4 overflow-hidden">
            <table className="w-full border-collapse border text-sm">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="p-2 border text-left">Effective Date</th>
                        <th className="p-2 border text-left">Type</th>
                        <th className="p-2 border text-right">Amount</th>
                        <th className="p-2 border text-left">Note</th>
                    </tr>
                </thead>
                <tbody>
                    {data.map(d => (
                        <tr key={d.id}>
                            <td className="p-2 border">{new Date(d.effective_at).toLocaleDateString()}</td>
                            <td className="p-2 border font-semibold">{d.entry_type}</td>
                            <td className="p-2 border text-right">${Number(d.amount).toFixed(2)}</td>
                            <td className="p-2 border">{d.note}</td>
                        </tr>
                    ))}
                    {data.length === 0 && <tr><td colSpan={4} className="p-4 text-center">No entries</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
