const fs = require('fs');

const files = {
    'components/chargebacks/ChargebackOverviewCards.tsx': `
export function ChargebackOverviewCards({ overview }: { overview: any }) {
    if (!overview) return null;
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Total Reversals</h3>
                <p className="text-2xl text-red-600">\${Number(overview.total_reversal_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Total Recovered</h3>
                <p className="text-2xl text-green-600">\${Number(overview.total_recovered_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Written Off</h3>
                <p className="text-2xl text-gray-600">\${Number(overview.written_off_amount || 0).toFixed(2)}</p>
            </div>
            <div className="p-4 border rounded shadow-sm bg-white">
                <h3 className="text-sm font-semibold">Net Exposure</h3>
                <p className="text-2xl font-bold">\${Number(overview.outstanding_chargeback_amount || 0).toFixed(2)}</p>
            </div>
        </div>
    );
}
`,
    'components/chargebacks/ChargebackCaseTable.tsx': `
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
                            <td className="p-2 border text-right">\${Number(d.outstanding_amount).toFixed(2)}</td>
                            <td className="p-2 border">
                                <span className="px-2 py-1 bg-gray-200 rounded text-xs">{d.status}</span>
                            </td>
                            <td className="p-2 border text-center">
                                <Link href={\`\${basePath}/\${d.id}\`} className="text-blue-600 underline">View</Link>
                            </td>
                        </tr>
                    ))}
                    {data.length === 0 && <tr><td colSpan={6} className="p-4 text-center">No cases found</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
`,
    'components/chargebacks/AgencyChargebackExposureTable.tsx': `
import Link from 'next/link';
export function AgencyChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4 overflow-hidden">
            <table className="w-full border-collapse border text-sm">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="p-2 border text-left">Agency</th>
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
`,
    'components/chargebacks/AgentChargebackExposureTable.tsx': `
import Link from 'next/link';
export function AgentChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4 overflow-hidden">
            <table className="w-full border-collapse border text-sm">
                <thead className="bg-gray-100">
                    <tr>
                        <th className="p-2 border text-left">Agent</th>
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
`,
    'components/chargebacks/ChargebackEntryTable.tsx': `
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
                            <td className="p-2 border text-right">\${Number(d.amount).toFixed(2)}</td>
                            <td className="p-2 border">{d.note}</td>
                        </tr>
                    ))}
                    {data.length === 0 && <tr><td colSpan={4} className="p-4 text-center">No entries</td></tr>}
                </tbody>
            </table>
        </div>
    );
}
`
};

for (const [filepath, content] of Object.entries(files)) {
    fs.writeFileSync(filepath, content);
}
console.log("Fixed Chargebacks UI");
