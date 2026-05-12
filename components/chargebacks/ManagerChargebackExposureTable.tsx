import Link from 'next/link';

export function ManagerChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4 overflow-hidden">
            <table className="w-full border-collapse border text-sm">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="p-2 border text-left">Manager</th>
                        <th className="p-2 border text-right">Cases</th>
                        <th className="p-2 border text-right">Reversals</th>
                        <th className="p-2 border text-right">Recovered</th>
                        <th className="p-2 border text-right">Outstanding</th>
                    </tr>
                </thead>
                <tbody>
                    {data.map(d => (
                        <tr key={d.grouping_id}>
                            <td className="p-2 border">{d.grouping_name}</td>
                            <td className="p-2 border text-right">{d.chargeback_case_count}</td>
                            <td className="p-2 border text-right text-red-600">\${Number(d.total_reversal_amount).toFixed(2)}</td>
                            <td className="p-2 border text-right text-green-600">\${Number(d.total_recovered_amount).toFixed(2)}</td>
                            <td className="p-2 border text-right font-bold">\${Number(d.outstanding_chargeback_amount).toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}