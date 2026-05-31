import Link from 'next/link';

    export default function ProducerScorecardTable({ producers, basePath }: { producers: any[], basePath: string }) {
        return (
            <table className="w-full border-collapse border mt-4">
                <thead>
                    <tr className="bg-slate-800">
                        <th className="p-2 border">Producer</th>
                        <th className="p-2 border">Status</th>
                        <th className="p-2 border">Placed</th>
                        <th className="p-2 border">Net Comm</th>
                        <th className="p-2 border">Persistency 90</th>
                        <th className="p-2 border">CB Reversal %</th>
                        <th className="p-2 border">Action</th>
                    </tr>
                </thead>
                <tbody>
                    {producers.map(p => (
                        <tr key={p.grouping_id}>
                            <td className="p-2 border">{p.grouping_name}</td>
                            <td className="p-2 border font-bold">{p.status}</td>
                            <td className="p-2 border">{p.placed_policies}</td>
                            <td className="p-2 border">${(p.gross_commission - p.total_reversal_amount + p.total_recovered_amount).toFixed(2)}</td>
                            <td className="p-2 border">{(p.persistency_90 * 100).toFixed(1)}%</td>
                            <td className="p-2 border">{(p.chargeback_reversal_rate * 100).toFixed(1)}%</td>
                            <td className="p-2 border">
                                <Link href={`${basePath}/producers/${p.grouping_id}`} className="text-blue-600 underline">View Detail</Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    }