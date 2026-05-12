
import Link from 'next/link';
export function ChargebackCaseTable({ data, basePath }: { data: any[], basePath: string }) {
    return (
        <div className="bg-white rounded-md shadow mt-4 overflow-hidden">
            <table className="w-full border-collapse border text-sm">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="p-2 border text-left">Opened At</th>
                        <th className="p-2 border text-left">Agent</th>
                        <th className="p-2 border text-left">Reason</th>
                        <th className="p-2 border text-right">Outstanding</th>
                        <th className="p-2 border text-left">Status</th>
                        <th className="p-2 border text-center">Action</th>
                    </tr>
                </thead>
                <tbody>
                    {data.map(d => (
                        <tr key={d.id}>
                            <td className="p-2 border">{new Date(d.created_at).toLocaleDateString()}</td>
                            <td className="p-2 border">{d.agent_name}</td>
                            <td className="p-2 border">{d.reason}</td>
                            <td className="p-2 border text-right">${Number(d.outstanding_amount).toFixed(2)}</td>
                            <td className="p-2 border">
                                <span className="px-2 py-1 bg-gray-200 rounded text-xs">{d.status}</span>
                            </td>
                            <td className="p-2 border text-center">
                                <Link href={`${basePath}/${d.id}`} className="text-blue-600 underline">View</Link>
                            </td>
                        </tr>
                    ))}
                    {data.length === 0 && <tr><td colSpan={6} className="p-4 text-center">No cases found</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
