import Link from 'next/link';

    export default function UnderperformanceQueueTable({ queue, basePath }: { queue: any[], basePath: string }) {
        return (
            <table className="w-full border-collapse border mt-4 text-sm">
                <thead>
                    <tr className="bg-red-50">
                        <th className="p-2 border text-left">Producer</th>
                        <th className="p-2 border text-left">Status</th>
                        <th className="p-2 border text-left">Triggered Rules</th>
                        <th className="p-2 border">Action</th>
                    </tr>
                </thead>
                <tbody>
                    {queue.map(q => (
                        <tr key={q.grouping_id}>
                            <td className="p-2 border font-medium">{q.grouping_name}</td>
                            <td className="p-2 border font-bold text-red-600">{q.status}</td>
                            <td className="p-2 border">
                                <ul className="list-disc pl-4 text-xs">
                                    {q.evaluations?.filter((e: any) => !e.passed).map((e: any) => (
                                        <li key={e.rule_id}>{e.metric_key} {e.operator} {e.threshold_value} (Actual: {e.actual_value}) [{e.severity}]</li>
                                    ))}
                                </ul>
                            </td>
                            <td className="p-2 border text-center">
                                <Link href={`${basePath}/producers/${q.grouping_id}`} className="text-blue-600 underline">Review</Link>
                            </td>
                        </tr>
                    ))}
                    {queue.length === 0 && (
                        <tr>
                            <td colSpan={4} className="p-4 text-center text-gray-500">No underperforming producers found.</td>
                        </tr>
                    )}
                </tbody>
            </table>
        );
    }