const fs = require('fs');
const path = require('path');

const files = {
    'components/chargebacks/ChargebackOverviewCards.tsx': `'use client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export function ChargebackOverviewCards({ data }: { data: any }) {
    if (!data) return null;
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Total Cases</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{data.total_cases || 0}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Outstanding Chargeback</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-red-600">$\{(Number(data.total_outstanding) || 0).toLocaleString()}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Total Recovered</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-green-600">$\{(Number(data.total_recovered) || 0).toLocaleString()}</p></CardContent></Card>
            <Card><CardHeader className="pb-2"><CardTitle className="text-sm text-gray-500">Net Negative Impact</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-orange-600">$\{(Number(data.total_net_negative_impact) || 0).toLocaleString()}</p></CardContent></Card>
        </div>
    );
}`,

    'components/chargebacks/ChargebackCaseTable.tsx': `'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';

export function ChargebackCaseTable({ data, basePath }: { data: any[], basePath: string }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Opened At</TableHead><TableHead>Agent</TableHead><TableHead>Reason</TableHead><TableHead>Outstanding</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.id}>
                            <TableCell>{format(new Date(row.opened_at), 'MMM d, yyyy')}</TableCell>
                            <TableCell>{row.agent_name || 'N/A'}</TableCell>
                            <TableCell>{row.reason_code}</TableCell>
                            <TableCell className="font-medium text-red-600">$\{(Number(row.outstanding_chargeback_amount) || 0).toLocaleString()}</TableCell>
                            <TableCell><Badge variant="outline">{row.status}</Badge></TableCell>
                            <TableCell><Link href={\`\${basePath}/\${row.id}\`} className="text-blue-600 hover:underline">View</Link></TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}`,

    'components/chargebacks/ChargebackEntryTable.tsx': `'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';

export function ChargebackEntryTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Effective Date</TableHead><TableHead>Type</TableHead><TableHead>Amount</TableHead><TableHead>Note</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.id}>
                            <TableCell>{format(new Date(row.effective_at), 'MMM d, yyyy')}</TableCell>
                            <TableCell><Badge variant="outline">{row.entry_type}</Badge></TableCell>
                            <TableCell className={row.entry_type === 'REVERSAL' ? 'text-red-600' : 'text-green-600'}>
                                $\{Number(row.amount).toLocaleString()}
                            </TableCell>
                            <TableCell>{row.note || '-'}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}`,

    'components/chargebacks/AgentChargebackExposureTable.tsx': `'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function AgentChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Agent</TableHead><TableHead>Cases</TableHead><TableHead>Reversals</TableHead><TableHead>Recovered</TableHead><TableHead>Outstanding</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.agent_id}>
                            <TableCell>{row.agent_name}</TableCell>
                            <TableCell>{row.case_count}</TableCell>
                            <TableCell className="text-red-600">$\{(Number(row.total_reversals)||0).toLocaleString()}</TableCell>
                            <TableCell className="text-green-600">$\{(Number(row.total_recovered)||0).toLocaleString()}</TableCell>
                            <TableCell className="font-bold">$\{(Number(row.total_outstanding)||0).toLocaleString()}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}`,

    'components/chargebacks/ManagerChargebackExposureTable.tsx': `'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function ManagerChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Manager Downline</TableHead><TableHead>Cases</TableHead><TableHead>Reversals</TableHead><TableHead>Recovered</TableHead><TableHead>Outstanding</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.manager_id}>
                            <TableCell>{row.manager_name}</TableCell>
                            <TableCell>{row.case_count}</TableCell>
                            <TableCell className="text-red-600">$\{(Number(row.total_reversals)||0).toLocaleString()}</TableCell>
                            <TableCell className="text-green-600">$\{(Number(row.total_recovered)||0).toLocaleString()}</TableCell>
                            <TableCell className="font-bold">$\{(Number(row.total_outstanding)||0).toLocaleString()}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}`,

    'components/chargebacks/AgencyChargebackExposureTable.tsx': `'use client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function AgencyChargebackExposureTable({ data }: { data: any[] }) {
    return (
        <div className="bg-white rounded-md shadow mt-4">
            <Table>
                <TableHeader><TableRow><TableHead>Agency</TableHead><TableHead>Cases</TableHead><TableHead>Reversals</TableHead><TableHead>Recovered</TableHead><TableHead>Outstanding</TableHead></TableRow></TableHeader>
                <TableBody>
                    {data.map(row => (
                        <TableRow key={row.organization_id}>
                            <TableCell>{row.organization_name}</TableCell>
                            <TableCell>{row.case_count}</TableCell>
                            <TableCell className="text-red-600">$\{(Number(row.total_reversals)||0).toLocaleString()}</TableCell>
                            <TableCell className="text-green-600">$\{(Number(row.total_recovered)||0).toLocaleString()}</TableCell>
                            <TableCell className="font-bold">$\{(Number(row.total_outstanding)||0).toLocaleString()}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}`,

    'components/chargebacks/ChargebackFilters.tsx': `'use client';
export function ChargebackFilters({ filters, setFilters }: { filters: any, setFilters: any }) {
    return (
        <div className="flex gap-4 mb-4">
            <select className="border p-2 rounded" value={filters.status || ''} onChange={e => setFilters({...filters, status: e.target.value})}>
                <option value="">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="PARTIALLY_RECOVERED">Partially Recovered</option>
                <option value="RECOVERED">Recovered</option>
                <option value="WRITTEN_OFF">Written Off</option>
            </select>
        </div>
    );
}`,

    'app/(dashboard)/admin/chargebacks/page.tsx': `'use client';
import { useState, useEffect } from 'react';
import { ChargebackOverviewCards } from '@/components/chargebacks/ChargebackOverviewCards';
import { ChargebackCaseTable } from '@/components/chargebacks/ChargebackCaseTable';
import { AgencyChargebackExposureTable } from '@/components/chargebacks/AgencyChargebackExposureTable';
import { ChargebackFilters } from '@/components/chargebacks/ChargebackFilters';

export default function AdminChargebacksPage() {
    const [overview, setOverview] = useState(null);
    const [cases, setCases] = useState([]);
    const [agencies, setAgencies] = useState([]);
    const [filters, setFilters] = useState({});

    useEffect(() => {
        fetch('/api/admin/chargebacks/overview').then(r => r.json()).then(d => { if(d.ok) setOverview(d.data); });
        fetch('/api/admin/chargebacks/agencies').then(r => r.json()).then(d => { if(d.ok) setAgencies(d.data); });
    }, []);

    useEffect(() => {
        const query = new URLSearchParams(filters).toString();
        fetch('/api/admin/chargebacks?' + query).then(r => r.json()).then(d => { if(d.ok) setCases(d.data); });
    }, [filters]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-6">Chargeback Accounting Engine</h1>
            <ChargebackOverviewCards data={overview} />
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Agency Exposure</h2>
                <AgencyChargebackExposureTable data={agencies} />
            </div>
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Chargeback Cases</h2>
                <ChargebackFilters filters={filters} setFilters={setFilters} />
                <ChargebackCaseTable data={cases} basePath="/admin/chargebacks" />
            </div>
        </div>
    );
}`,

    'app/(dashboard)/admin/chargebacks/[id]/page.tsx': `'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ChargebackEntryTable } from '@/components/chargebacks/ChargebackEntryTable';

export default function AdminChargebackDetail() {
    const params = useParams();
    const [caseData, setCaseData] = useState<any>(null);

    useEffect(() => {
        fetch('/api/admin/chargebacks/' + params.id).then(r => r.json()).then(d => { if(d.ok) setCaseData(d.data); });
    }, [params.id]);

    if (!caseData) return <div className="p-6">Loading...</div>;

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-2">Chargeback Case {caseData.reason_code}</h1>
            <p className="text-gray-500 mb-6">Status: {caseData.status} | Agent: {caseData.agent_name}</p>
            
            <div className="grid grid-cols-3 gap-4 mb-8 bg-white p-4 rounded shadow">
                <div><span className="text-gray-500">Reversals:</span> <span className="text-red-600 font-bold">$\{(Number(caseData.total_reversal_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Recovered:</span> <span className="text-green-600 font-bold">$\{(Number(caseData.total_recovered_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Outstanding:</span> <span className="font-bold">$\{(Number(caseData.outstanding_chargeback_amount)||0).toLocaleString()}</span></div>
            </div>

            <h2 className="text-xl font-bold mb-4">Ledger Entries</h2>
            <ChargebackEntryTable data={caseData.entries || []} />
        </div>
    );
}`,

    'app/(dashboard)/agency/chargebacks/page.tsx': `'use client';
import { useState, useEffect } from 'react';
import { ChargebackOverviewCards } from '@/components/chargebacks/ChargebackOverviewCards';
import { ChargebackCaseTable } from '@/components/chargebacks/ChargebackCaseTable';
import { AgentChargebackExposureTable } from '@/components/chargebacks/AgentChargebackExposureTable';
import { ChargebackFilters } from '@/components/chargebacks/ChargebackFilters';

export default function AgencyChargebacksPage() {
    const [overview, setOverview] = useState(null);
    const [cases, setCases] = useState([]);
    const [agents, setAgents] = useState([]);
    const [filters, setFilters] = useState({});

    useEffect(() => {
        fetch('/api/agency/chargebacks/overview').then(r => r.json()).then(d => { if(d.ok) setOverview(d.data); });
        fetch('/api/agency/chargebacks/agents').then(r => r.json()).then(d => { if(d.ok) setAgents(d.data); });
    }, []);

    useEffect(() => {
        const query = new URLSearchParams(filters).toString();
        fetch('/api/agency/chargebacks?' + query).then(r => r.json()).then(d => { if(d.ok) setCases(d.data); });
    }, [filters]);

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-6">Chargeback Accounting</h1>
            <ChargebackOverviewCards data={overview} />
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Agent Exposure</h2>
                <AgentChargebackExposureTable data={agents} />
            </div>
            <div className="mt-8">
                <h2 className="text-xl font-bold mb-4">Chargeback Cases</h2>
                <ChargebackFilters filters={filters} setFilters={setFilters} />
                <ChargebackCaseTable data={cases} basePath="/agency/chargebacks" />
            </div>
        </div>
    );
}`,

    'app/(dashboard)/agency/chargebacks/[id]/page.tsx': `'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ChargebackEntryTable } from '@/components/chargebacks/ChargebackEntryTable';

export default function AgencyChargebackDetail() {
    const params = useParams();
    const [caseData, setCaseData] = useState<any>(null);

    useEffect(() => {
        fetch('/api/agency/chargebacks/' + params.id).then(r => r.json()).then(d => { if(d.ok) setCaseData(d.data); });
    }, [params.id]);

    if (!caseData) return <div className="p-6">Loading...</div>;

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-2">Chargeback Case {caseData.reason_code}</h1>
            <p className="text-gray-500 mb-6">Status: {caseData.status} | Agent: {caseData.agent_name}</p>
            
            <div className="grid grid-cols-3 gap-4 mb-8 bg-white p-4 rounded shadow">
                <div><span className="text-gray-500">Reversals:</span> <span className="text-red-600 font-bold">$\{(Number(caseData.total_reversal_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Recovered:</span> <span className="text-green-600 font-bold">$\{(Number(caseData.total_recovered_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-gray-500">Outstanding:</span> <span className="font-bold">$\{(Number(caseData.outstanding_chargeback_amount)||0).toLocaleString()}</span></div>
            </div>

            <h2 className="text-xl font-bold mb-4">Ledger Entries</h2>
            <ChargebackEntryTable data={caseData.entries || []} />
        </div>
    );
}`
};

for (const [routePath, content] of Object.entries(files)) {
    const fullPath = path.join(__dirname, routePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content, 'utf8');
    console.log('Created UI:', routePath);
}
