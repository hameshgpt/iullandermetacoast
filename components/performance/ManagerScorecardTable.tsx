export default function ManagerScorecardTable({ managers }: { managers: any[] }) {
        return (
            <table className="w-full border-collapse border mt-4">
                <thead>
                    <tr className="bg-slate-800">
                        <th className="p-2 border">Manager</th>
                        <th className="p-2 border">Status</th>
                        <th className="p-2 border">Downline Placed</th>
                        <th className="p-2 border">CB Reversal %</th>
                        <th className="p-2 border">Open Cases</th>
                    </tr>
                </thead>
                <tbody>
                    {managers.map(m => (
                        <tr key={m.grouping_id}>
                            <td className="p-2 border">{m.grouping_name}</td>
                            <td className="p-2 border font-bold">{m.status}</td>
                            <td className="p-2 border">{m.placed_policies}</td>
                            <td className="p-2 border">{(m.chargeback_reversal_rate * 100).toFixed(1)}%</td>
                            <td className="p-2 border">{m.open_case_count}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    }