const fs = require('fs');
const path = require('path');

const componentsDir = path.join(__dirname, 'components/performance');
fs.mkdirSync(componentsDir, { recursive: true });

const components = {
    'PerformanceOverviewCards.tsx': `export default function PerformanceOverviewCards({ data }: { data: any }) {
        if (!data) return null;
        return (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Placed Policies</h3>
                    <p className="text-2xl">{data.placed_policies}</p>
                </div>
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Net Commissions</h3>
                    <p className="text-2xl">\${Number(data.gross_commission - data.total_reversal_amount + data.total_recovered_amount).toFixed(2)}</p>
                </div>
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Chargeback Reversal Rate</h3>
                    <p className="text-2xl">{(data.chargeback_reversal_rate * 100).toFixed(2)}%</p>
                </div>
                <div className="p-4 border rounded shadow-sm">
                    <h3 className="text-sm font-semibold">Persistency (90d)</h3>
                    <p className="text-2xl">{(data.persistency_90 * 100).toFixed(2)}%</p>
                </div>
            </div>
        );
    }`,
    'ProducerScorecardTable.tsx': `import Link from 'next/link';

    export default function ProducerScorecardTable({ producers, basePath }: { producers: any[], basePath: string }) {
        return (
            <table className="w-full border-collapse border mt-4">
                <thead>
                    <tr className="bg-gray-100">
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
                            <td className="p-2 border">\${(p.gross_commission - p.total_reversal_amount + p.total_recovered_amount).toFixed(2)}</td>
                            <td className="p-2 border">{(p.persistency_90 * 100).toFixed(1)}%</td>
                            <td className="p-2 border">{(p.chargeback_reversal_rate * 100).toFixed(1)}%</td>
                            <td className="p-2 border">
                                <Link href={\`\${basePath}/producers/\${p.grouping_id}\`} className="text-blue-600 underline">View Detail</Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        );
    }`,
    'ManagerScorecardTable.tsx': `export default function ManagerScorecardTable({ managers }: { managers: any[] }) {
        return (
            <table className="w-full border-collapse border mt-4">
                <thead>
                    <tr className="bg-gray-100">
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
    }`,
    'AgencyScorecardTable.tsx': `export default function AgencyScorecardTable({ agencies }: { agencies: any[] }) {
        return (
            <table className="w-full border-collapse border mt-4">
                <thead>
                    <tr className="bg-gray-100">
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
    }`,
    'UnderperformanceQueueTable.tsx': `import Link from 'next/link';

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
                                <Link href={\`\${basePath}/producers/\${q.grouping_id}\`} className="text-blue-600 underline">Review</Link>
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
    }`,
    'PerformanceFilters.tsx': `export default function PerformanceFilters({ windowType, setWindowType }: { windowType: string, setWindowType: (v: string) => void }) {
        return (
            <div className="flex gap-2 items-center mb-4">
                <label className="font-semibold text-sm">Time Window:</label>
                <select className="border p-2 rounded text-sm" value={windowType} onChange={e => setWindowType(e.target.value)}>
                    <option value="MTD">Month to Date</option>
                    <option value="LAST_30D">Last 30 Days</option>
                    <option value="LAST_60D">Last 60 Days</option>
                    <option value="LAST_90D">Last 90 Days</option>
                </select>
            </div>
        );
    }`,
    'ProducerScorecardDetail.tsx': `export default function ProducerScorecardDetail({ producer }: { producer: any }) {
        if (!producer) return <div>Producer not found</div>;
        
        return (
            <div className="bg-white p-6 border rounded shadow-sm">
                <h2 className="text-2xl font-bold mb-2">{producer.grouping_name} <span className="text-sm font-normal bg-gray-200 px-2 py-1 rounded ml-2">{producer.status}</span></h2>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6">
                    <div><span className="text-gray-500 text-sm">Placed</span><p className="text-lg">{producer.placed_policies}</p></div>
                    <div><span className="text-gray-500 text-sm">Gross Comm</span><p className="text-lg">\${Number(producer.gross_commission).toFixed(2)}</p></div>
                    <div><span className="text-gray-500 text-sm">Persistency 90</span><p className="text-lg">{(producer.persistency_90 * 100).toFixed(1)}%</p></div>
                    <div><span className="text-gray-500 text-sm">CB Reversal Rate</span><p className="text-lg text-red-600">{(producer.chargeback_reversal_rate * 100).toFixed(1)}%</p></div>
                </div>

                <h3 className="font-bold text-lg mb-2">Standards Evaluation</h3>
                <table className="w-full border-collapse border text-sm">
                    <thead>
                        <tr className="bg-gray-50">
                            <th className="p-2 border text-left">Metric</th>
                            <th className="p-2 border text-left">Rule</th>
                            <th className="p-2 border text-left">Actual</th>
                            <th className="p-2 border text-left">Result</th>
                        </tr>
                    </thead>
                    <tbody>
                        {producer.evaluations?.map((e: any) => (
                            <tr key={e.rule_id} className={e.passed ? '' : 'bg-red-50'}>
                                <td className="p-2 border">{e.metric_key}</td>
                                <td className="p-2 border">{e.operator} {e.threshold_value}</td>
                                <td className="p-2 border">{e.actual_value}</td>
                                <td className="p-2 border font-bold">
                                    {e.passed ? <span className="text-green-600">PASS</span> : <span className="text-red-600">FAIL ({e.severity})</span>}
                                </td>
                            </tr>
                        ))}
                        {(!producer.evaluations || producer.evaluations.length === 0) && (
                            <tr><td colSpan={4} className="p-4 text-center">No standards evaluated.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        );
    }`,
    'StandardsRuleTable.tsx': `export default function StandardsRuleTable({ standards }: { standards: any[] }) {
        return (
            <div>
                {standards.map(set => (
                    <div key={set.id} className="mb-6 p-4 border rounded">
                        <h3 className="font-bold mb-2">{set.name} ({set.scope_type})</h3>
                        <table className="w-full border-collapse border text-sm">
                            <thead>
                                <tr className="bg-gray-100">
                                    <th className="p-2 border text-left">Metric</th>
                                    <th className="p-2 border text-left">Operator</th>
                                    <th className="p-2 border text-left">Threshold</th>
                                    <th className="p-2 border text-left">Severity</th>
                                </tr>
                            </thead>
                            <tbody>
                                {set.rules?.map((r: any) => (
                                    <tr key={r.id}>
                                        <td className="p-2 border">{r.metric_key}</td>
                                        <td className="p-2 border">{r.operator}</td>
                                        <td className="p-2 border">{r.threshold_value}</td>
                                        <td className="p-2 border">{r.severity}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ))}
            </div>
        );
    }`
};

for (const [name, content] of Object.entries(components)) {
    fs.writeFileSync(path.join(componentsDir, name), content);
}

const adminPageDir = path.join(__dirname, 'app/(dashboard)/admin/performance');
fs.mkdirSync(adminPageDir, { recursive: true });
fs.writeFileSync(path.join(adminPageDir, 'page.tsx'), `"use client";
import { useState, useEffect } from 'react';
import PerformanceOverviewCards from '@/components/performance/PerformanceOverviewCards';
import ProducerScorecardTable from '@/components/performance/ProducerScorecardTable';
import ManagerScorecardTable from '@/components/performance/ManagerScorecardTable';
import AgencyScorecardTable from '@/components/performance/AgencyScorecardTable';
import UnderperformanceQueueTable from '@/components/performance/UnderperformanceQueueTable';
import PerformanceFilters from '@/components/performance/PerformanceFilters';

export default function AdminPerformanceDashboard() {
    const [windowType, setWindowType] = useState('MTD');
    const [overview, setOverview] = useState(null);
    const [producers, setProducers] = useState([]);
    const [managers, setManagers] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [queue, setQueue] = useState([]);

    useEffect(() => {
        fetch(\`/api/admin/performance/overview?window_type=\${windowType}\`).then(r => r.json()).then(d => setOverview(d.data));
        fetch(\`/api/admin/performance/producers?window_type=\${windowType}\`).then(r => r.json()).then(d => setProducers(d.data || []));
        fetch(\`/api/admin/performance/managers?window_type=\${windowType}\`).then(r => r.json()).then(d => setManagers(d.data || []));
        fetch(\`/api/admin/performance/agencies?window_type=\${windowType}\`).then(r => r.json()).then(d => setAgencies(d.data || []));
        fetch(\`/api/admin/performance/underperformance?window_type=\${windowType}\`).then(r => r.json()).then(d => setQueue(d.data || []));
    }, [windowType]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-4">Admin Performance Accountability</h1>
            <PerformanceFilters windowType={windowType} setWindowType={setWindowType} />
            <PerformanceOverviewCards data={overview} />
            
            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Underperformance Queue</h2>
                <UnderperformanceQueueTable queue={queue} basePath="/admin/performance" />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Agency Scorecards</h2>
                <AgencyScorecardTable agencies={agencies} />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Manager Scorecards</h2>
                <ManagerScorecardTable managers={managers} />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Producer Scorecards</h2>
                <ProducerScorecardTable producers={producers} basePath="/admin/performance" />
            </div>
        </div>
    );
}`);

const adminDetailPageDir = path.join(__dirname, 'app/(dashboard)/admin/performance/producers/[id]');
fs.mkdirSync(adminDetailPageDir, { recursive: true });
fs.writeFileSync(path.join(adminDetailPageDir, 'page.tsx'), `"use client";
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import ProducerScorecardDetail from '@/components/performance/ProducerScorecardDetail';
import PerformanceFilters from '@/components/performance/PerformanceFilters';

export default function AdminProducerDetail() {
    const params = useParams();
    const [windowType, setWindowType] = useState('MTD');
    const [producer, setProducer] = useState(null);

    useEffect(() => {
        fetch(\`/api/admin/performance/producers/\${params.id}?window_type=\${windowType}\`)
            .then(r => r.json())
            .then(d => setProducer(d.data));
    }, [params.id, windowType]);

    return (
        <div className="p-6 max-w-4xl">
            <PerformanceFilters windowType={windowType} setWindowType={setWindowType} />
            <ProducerScorecardDetail producer={producer} />
        </div>
    );
}`);

const agencyPageDir = path.join(__dirname, 'app/(dashboard)/agency/performance');
fs.mkdirSync(agencyPageDir, { recursive: true });
fs.writeFileSync(path.join(agencyPageDir, 'page.tsx'), `"use client";
import { useState, useEffect } from 'react';
import PerformanceOverviewCards from '@/components/performance/PerformanceOverviewCards';
import ProducerScorecardTable from '@/components/performance/ProducerScorecardTable';
import ManagerScorecardTable from '@/components/performance/ManagerScorecardTable';
import UnderperformanceQueueTable from '@/components/performance/UnderperformanceQueueTable';
import PerformanceFilters from '@/components/performance/PerformanceFilters';

export default function AgencyPerformanceDashboard() {
    const [windowType, setWindowType] = useState('MTD');
    const [overview, setOverview] = useState(null);
    const [producers, setProducers] = useState([]);
    const [managers, setManagers] = useState([]);
    const [queue, setQueue] = useState([]);

    useEffect(() => {
        fetch(\`/api/agency/performance/overview?window_type=\${windowType}\`).then(r => r.json()).then(d => setOverview(d.data));
        fetch(\`/api/agency/performance/producers?window_type=\${windowType}\`).then(r => r.json()).then(d => setProducers(d.data || []));
        fetch(\`/api/agency/performance/managers?window_type=\${windowType}\`).then(r => r.json()).then(d => setManagers(d.data || []));
        fetch(\`/api/agency/performance/underperformance?window_type=\${windowType}\`).then(r => r.json()).then(d => setQueue(d.data || []));
    }, [windowType]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-4">Agency Performance Scorecards</h1>
            <PerformanceFilters windowType={windowType} setWindowType={setWindowType} />
            <PerformanceOverviewCards data={overview} />
            
            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2 text-red-600">Underperformance Queue</h2>
                <UnderperformanceQueueTable queue={queue} basePath="/agency/performance" />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Team Managers</h2>
                <ManagerScorecardTable managers={managers} />
            </div>

            <div className="mt-8">
                <h2 className="text-xl font-semibold mb-2">Team Producers</h2>
                <ProducerScorecardTable producers={producers} basePath="/agency/performance" />
            </div>
        </div>
    );
}`);

const agencyDetailPageDir = path.join(__dirname, 'app/(dashboard)/agency/performance/producers/[id]');
fs.mkdirSync(agencyDetailPageDir, { recursive: true });
fs.writeFileSync(path.join(agencyDetailPageDir, 'page.tsx'), `"use client";
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import ProducerScorecardDetail from '@/components/performance/ProducerScorecardDetail';
import PerformanceFilters from '@/components/performance/PerformanceFilters';

export default function AgencyProducerDetail() {
    const params = useParams();
    const [windowType, setWindowType] = useState('MTD');
    const [producer, setProducer] = useState(null);

    useEffect(() => {
        fetch(\`/api/agency/performance/producers/\${params.id}?window_type=\${windowType}\`)
            .then(r => r.json())
            .then(d => setProducer(d.data));
    }, [params.id, windowType]);

    return (
        <div className="p-6 max-w-4xl">
            <PerformanceFilters windowType={windowType} setWindowType={setWindowType} />
            <ProducerScorecardDetail producer={producer} />
        </div>
    );
}`);

console.log("UI Components and Pages created.");
