export default function AgencyScorecardTable({ agencies }: { agencies: any[] }) {
        return (
            <table className="w-full border-collapse border mt-4">
                <thead>
                    <tr className="bg-slate-800">
                        <th className="p-2 border">Agency</th>
                        <th className="p-2 border">Status</th>
                        <th className="p-2 border">Placed</th>
                        <th className="p-2 border">CB Reversal %</th>
                        <th className="p-2 border">Persistency 90</th>
                    </tr>
                </thead>
                <tbody>
                    {agencies.map(a => (
                        <tr key={a.grouping_id}>
                            <td className="p-2 border">{a.grouping_name}</td>
                            <td className="p-2 border font-bold">{a.status}</td>
                            <td className="p-2 border">{a.placed_policies}</td>
                            <td className="p-2 border">{(a.chargeback_reversal_rate * 100).toFixed(1)}%</td>
                            <td className="p-2 border">{(a.persistency_90 * 100).toFixed(1)}%</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    }