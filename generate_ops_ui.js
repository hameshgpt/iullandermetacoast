const fs = require('fs');
const path = require('path');

const opsPagesDir = path.join('app', '(dashboard)', 'admin', 'ops');
const componentsDir = path.join('components', 'ops');

fs.mkdirSync(path.join(opsPagesDir, 'exceptions'), { recursive: true });
fs.mkdirSync(path.join(opsPagesDir, 'repairs'), { recursive: true });
fs.mkdirSync(componentsDir, { recursive: true });

// --- Pages ---

const exceptionsPage = `import { ExceptionOverviewCards } from '@/components/ops/ExceptionOverviewCards';
import { CaseExceptionsTable } from '@/components/ops/CaseExceptionsTable';
import { PayoutExceptionsTable } from '@/components/ops/PayoutExceptionsTable';
import { JobExceptionsTable } from '@/components/ops/JobExceptionsTable';
import { IntegrityExceptionsTable } from '@/components/ops/IntegrityExceptionsTable';
import { requireRole } from '@/lib/auth/require-role';
import { requireUser } from '@/lib/auth/require-user';

export default async function ExceptionsPage() {
    const user = await requireUser();
    requireRole(user, ['ADMIN', 'OPS']);

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Exception Operations Hub</h1>
                <p className="text-slate-500 mt-1">Deterministic anomaly queues and operator repair surfaces.</p>
            </div>
            
            <ExceptionOverviewCards />
            
            <div className="space-y-12">
                <section>
                    <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Case & Pipeline Exceptions</h2>
                    <CaseExceptionsTable />
                </section>
                
                <section>
                    <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Financial & Payout Exceptions</h2>
                    <PayoutExceptionsTable />
                </section>
                
                <section>
                    <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Job & Automation Exceptions</h2>
                    <JobExceptionsTable />
                </section>
                
                <section>
                    <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b pb-2">Data Integrity Exceptions</h2>
                    <IntegrityExceptionsTable />
                </section>
            </div>
        </div>
    );
}
`;
fs.writeFileSync(path.join(opsPagesDir, 'exceptions', 'page.tsx'), exceptionsPage);

const repairsPage = `import { RepairHistoryTable } from '@/components/ops/RepairHistoryTable';
import { requireRole } from '@/lib/auth/require-role';
import { requireUser } from '@/lib/auth/require-user';

export default async function RepairsPage() {
    const user = await requireUser();
    requireRole(user, ['ADMIN', 'OPS']);

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Operator Repair History</h1>
                <p className="text-slate-500 mt-1">Durable audit ledger of manual state mutations and reconciliations.</p>
            </div>
            
            <RepairHistoryTable />
        </div>
    );
}
`;
fs.writeFileSync(path.join(opsPagesDir, 'repairs', 'page.tsx'), repairsPage);

// --- Components ---

const sharedHooks = `
// Basic generic data fetching component structure for UI mocks
`;

const components = {
    'ExceptionOverviewCards.tsx': `'use client';
import { useEffect, useState } from 'react';
import { Activity, Briefcase, DollarSign, Database, AlertCircle } from 'lucide-react';

export function ExceptionOverviewCards() {
    const [data, setData] = useState<any>(null);
    useEffect(() => {
        fetch('/api/admin/ops/exceptions/overview').then(r => r.json()).then(d => setData(d.data));
    }, []);

    if (!data) return <div className="h-24 bg-slate-100 rounded-xl animate-pulse"></div>;

    const cards = [
        { label: 'Case Exceptions', val: data.case_exceptions_count, icon: Briefcase, color: 'text-blue-600' },
        { label: 'Payout Exceptions', val: data.payout_exceptions_count, icon: DollarSign, color: 'text-emerald-600' },
        { label: 'Job Exceptions', val: data.job_exceptions_count, icon: Activity, color: 'text-purple-600' },
        { label: 'Integrity Exceptions', val: data.integrity_exceptions_count, icon: Database, color: 'text-amber-600' }
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {cards.map(c => (
                <div key={c.label} className="bg-white border rounded-xl p-5 flex items-center justify-between shadow-sm">
                    <div>
                        <p className="text-sm font-medium text-slate-500">{c.label}</p>
                        <p className="text-2xl font-bold text-slate-900 mt-1">{c.val}</p>
                    </div>
                    <div className={\`p-3 bg-slate-50 rounded-lg \${c.color}\`}>
                        <c.icon className="w-5 h-5" />
                    </div>
                </div>
            ))}
        </div>
    );
}`,
    'RepairActionDrawer.tsx': `'use client';
import { useState } from 'react';

export function RepairActionDrawer({ exception, onClose, onRefresh }: { exception: any, onClose: () => void, onRefresh: () => void }) {
    const [note, setNote] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleRepair = async (repairType: string) => {
        if (!note.trim()) {
            setError('A descriptive note is required to execute a repair.');
            return;
        }
        setLoading(true);
        try {
            const res = await fetch('/api/admin/ops/exceptions/repair', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    target_entity_type: exception.target_entity_type,
                    target_entity_id: exception.target_entity_id,
                    repair_type: repairType,
                    note
                })
            });
            const data = await res.json();
            if (data.ok) {
                onRefresh();
                onClose();
            } else {
                setError(data.error || 'Failed to execute repair');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-y-0 right-0 w-96 bg-white shadow-2xl border-l flex flex-col z-50">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50">
                <h3 className="font-semibold text-slate-900">Execute Repair Action</h3>
                <button onClick={onClose} className="text-slate-400 hover:text-slate-600">×</button>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
                <div className="p-3 bg-red-50 text-red-900 rounded border border-red-100 text-sm">
                    <strong>{exception.reason_code}</strong>
                    <p className="mt-1">{exception.reason_label}</p>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Target Entity</label>
                    <div className="text-xs text-slate-500 font-mono bg-slate-50 p-2 rounded border">
                        {exception.target_entity_type} / {exception.target_entity_id}
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Operator Note (Required)</label>
                    <textarea 
                        className="w-full border rounded-md p-2 text-sm" 
                        rows={3} 
                        placeholder="Explain why this repair is being executed..."
                        value={note}
                        onChange={e => setNote(e.target.value)}
                    />
                    {error && <p className="text-red-500 text-xs mt-1">{error}</p>}
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Available Actions</label>
                    <div className="space-y-2">
                        {exception.recommended_repair_types.map((rt: string) => (
                            <button 
                                key={rt}
                                onClick={() => handleRepair(rt)}
                                disabled={loading}
                                className="w-full text-left p-3 text-sm font-medium bg-white border border-slate-200 rounded-md shadow-sm hover:border-slate-300 hover:bg-slate-50 transition"
                            >
                                Execute {rt.replace(/_/g, ' ')}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}`,
    'GenericExceptionTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { RepairActionDrawer } from './RepairActionDrawer';

export function GenericExceptionTable({ endpoint }: { endpoint: string }) {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedException, setSelectedException] = useState<any>(null);

    const load = () => {
        setLoading(true);
        fetch(endpoint).then(r => r.json()).then(d => {
            setData(d.data || []);
            setLoading(false);
        });
    };

    useEffect(() => { load(); }, [endpoint]);

    if (loading) return <div className="h-32 bg-slate-50 rounded-xl border flex items-center justify-center text-slate-400">Loading...</div>;

    if (data.length === 0) return (
        <div className="bg-white border border-dashed rounded-xl p-8 text-center">
            <p className="text-slate-500">No exceptions found in this queue.</p>
        </div>
    );

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
            <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500 border-b">
                    <tr>
                        <th className="px-4 py-3 font-medium">Reason Code</th>
                        <th className="px-4 py-3 font-medium">Entity Type</th>
                        <th className="px-4 py-3 font-medium">Entity ID</th>
                        <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {data.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                            <td className="px-4 py-3">
                                <span className="font-medium text-red-700 bg-red-50 px-2 py-0.5 rounded text-xs border border-red-100">
                                    {row.reason_code}
                                </span>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">{row.target_entity_type}</td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.target_entity_id.split('-')[0]}...</td>
                            <td className="px-4 py-3 text-right">
                                <button onClick={() => setSelectedException(row)} className="text-blue-600 hover:text-blue-800 font-medium text-xs">
                                    Review & Repair
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {selectedException && (
                <RepairActionDrawer 
                    exception={selectedException} 
                    onClose={() => setSelectedException(null)}
                    onRefresh={load}
                />
            )}
        </div>
    );
}`,
    'CaseExceptionsTable.tsx': `import { GenericExceptionTable } from './GenericExceptionTable';\nexport function CaseExceptionsTable() { return <GenericExceptionTable endpoint="/api/admin/ops/exceptions/cases" />; }`,
    'PayoutExceptionsTable.tsx': `import { GenericExceptionTable } from './GenericExceptionTable';\nexport function PayoutExceptionsTable() { return <GenericExceptionTable endpoint="/api/admin/ops/exceptions/payouts" />; }`,
    'JobExceptionsTable.tsx': `import { GenericExceptionTable } from './GenericExceptionTable';\nexport function JobExceptionsTable() { return <GenericExceptionTable endpoint="/api/admin/ops/exceptions/jobs" />; }`,
    'IntegrityExceptionsTable.tsx': `import { GenericExceptionTable } from './GenericExceptionTable';\nexport function IntegrityExceptionsTable() { return <GenericExceptionTable endpoint="/api/admin/ops/exceptions/integrity" />; }`,
    'RepairHistoryTable.tsx': `'use client';
import { useEffect, useState } from 'react';

export function RepairHistoryTable() {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<any>(null);

    useEffect(() => {
        fetch('/api/admin/ops/repairs').then(r => r.json()).then(d => {
            setData(d.data || []);
            setLoading(false);
        });
    }, []);

    if (loading) return <div className="h-64 bg-slate-50 rounded-xl border"></div>;

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm flex flex-col">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Timestamp</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium">Repair Type</th>
                            <th className="px-4 py-3 font-medium">Entity</th>
                            <th className="px-4 py-3 font-medium">Operator</th>
                            <th className="px-4 py-3 font-medium text-right">Details</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{new Date(row.created_at).toLocaleString()}</td>
                                <td className="px-4 py-3">
                                    <span className={\`px-2 py-0.5 rounded text-xs font-medium border \${
                                        row.status === 'SUCCEEDED' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                        row.status === 'FAILED' ? 'bg-red-50 text-red-700 border-red-100' :
                                        'bg-amber-50 text-amber-700 border-amber-100'
                                    }\`}>
                                        {row.status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 font-medium text-slate-700">{row.repair_type}</td>
                                <td className="px-4 py-3 font-mono text-xs text-slate-500">{row.target_entity_type}</td>
                                <td className="px-4 py-3 text-slate-600">{row.operator_email || 'Unknown'}</td>
                                <td className="px-4 py-3 text-right">
                                    <button onClick={() => setSelected(row)} className="text-blue-600 hover:text-blue-800 text-xs font-medium">View Snapshot</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            
            {selected && (
                <div className="fixed inset-y-0 right-0 w-1/3 bg-white shadow-2xl border-l flex flex-col z-50">
                    <div className="p-4 border-b flex justify-between items-center bg-slate-50">
                        <h3 className="font-semibold text-slate-900">Repair Audit Detail</h3>
                        <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">×</button>
                    </div>
                    <div className="p-4 flex-1 overflow-y-auto space-y-6">
                        <div>
                            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Operator Note</h4>
                            <p className="text-sm bg-slate-50 p-3 rounded border text-slate-700 italic">"{selected.note}"</p>
                        </div>
                        {selected.error_message && (
                            <div>
                                <h4 className="text-xs font-semibold text-red-500 uppercase tracking-wider mb-2">Error</h4>
                                <p className="text-sm bg-red-50 p-3 rounded border border-red-100 text-red-700">{selected.error_message}</p>
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Before Snapshot</h4>
                                <pre className="text-xs bg-slate-900 text-slate-300 p-3 rounded overflow-x-auto">
                                    {JSON.stringify(selected.before_snapshot, null, 2) || 'null'}
                                </pre>
                            </div>
                            <div>
                                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">After / Result</h4>
                                <pre className="text-xs bg-slate-900 text-emerald-400 p-3 rounded overflow-x-auto">
                                    {JSON.stringify(selected.after_snapshot || selected.result_payload, null, 2) || 'null'}
                                </pre>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}`
};

for (const [file, content] of Object.entries(components)) {
    fs.writeFileSync(path.join(componentsDir, file), content);
}

console.log('Ops UI components and pages generated successfully.');
