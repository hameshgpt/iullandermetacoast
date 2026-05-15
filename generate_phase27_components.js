const fs = require('fs');
const path = require('path');

const components = {
    'components/finance/CommissionStatusSummaryCards.tsx': `'use client';
export function CommissionStatusSummaryCards() {
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-sm font-medium text-slate-500">Pending Review</div>
                <div className="mt-2 text-2xl font-bold text-slate-900">--</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-emerald-100 shadow-sm">
                <div className="text-sm font-medium text-emerald-600">Marked Paid</div>
                <div className="mt-2 text-2xl font-bold text-emerald-900">--</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-rose-100 shadow-sm">
                <div className="text-sm font-medium text-rose-600">Chargebacks</div>
                <div className="mt-2 text-2xl font-bold text-rose-900">--</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-sm font-medium text-slate-500">Processed Today</div>
                <div className="mt-2 text-2xl font-bold text-slate-900">--</div>
            </div>
        </div>
    );
}`,

    'components/finance/CommissionStatusFilters.tsx': `'use client';
import { useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

export function CommissionStatusFilters({ isHistory = false }: { isHistory?: boolean }) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    
    const [filters, setFilters] = useState<any>({});

    useEffect(() => {
        const current: any = {};
        searchParams.forEach((value, key) => {
            current[key] = value;
        });
        setFilters(current);
    }, [searchParams]);

    const handleApply = () => {
        const params = new URLSearchParams();
        for (const [k, v] of Object.entries(filters)) {
            if (v !== '' && v !== undefined) params.set(k, v as string);
        }
        router.push(\`\${pathname}?\${params.toString()}\`);
    };

    const handleChange = (k: string, v: string) => {
        setFilters((prev: any) => ({ ...prev, [k]: v }));
    };

    return (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Organization ID</label>
                    <input type="text" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.organization_id || ''} onChange={e => handleChange('organization_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Carrier ID</label>
                    <input type="text" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.carrier_id || ''} onChange={e => handleChange('carrier_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
                    <select className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.commission_status || ''} onChange={e => handleChange('commission_status', e.target.value)}>
                        <option value="">All</option>
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="CHARGEBACK">CHARGEBACK</option>
                    </select>
                </div>
                {isHistory && (
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Reason Code</label>
                        <input type="text" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.reason_code || ''} onChange={e => handleChange('reason_code', e.target.value)} />
                    </div>
                )}
                {!isHistory && (
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Search (Policy / ID)</label>
                        <input type="text" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.search || ''} onChange={e => handleChange('search', e.target.value)} />
                    </div>
                )}
            </div>
            <div className="flex justify-end">
                <button onClick={handleApply} className="bg-slate-900 text-white px-4 py-2 rounded-md text-sm font-medium">
                    Apply Filters
                </button>
            </div>
        </div>
    );
}`,

    'components/finance/CommissionStatusTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { UpdateCommissionStatusDrawer } from './UpdateCommissionStatusDrawer';

export function CommissionStatusTable() {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedRecord, setSelectedRecord] = useState<any>(null);
    const searchParams = useSearchParams();

    const load = () => {
        setLoading(true);
        const query = searchParams.toString();
        const url = query ? \`/api/admin/finance/commission-status?\${query}\` : '/api/admin/finance/commission-status';
        fetch(url).then(r => r.json()).then(d => {
            setData(d.data || []);
            setLoading(false);
        });
    };

    useEffect(() => { load(); }, [searchParams]);

    if (loading) return <div className="h-32 bg-slate-50 border rounded-xl flex items-center justify-center text-slate-400">Loading...</div>;

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Policy</th>
                            <th className="px-4 py-3 font-medium">Carrier</th>
                            <th className="px-4 py-3 font-medium">Agent</th>
                            <th className="px-4 py-3 font-medium">Current Status</th>
                            <th className="px-4 py-3 font-medium">Last Updated</th>
                            <th className="px-4 py-3 font-medium text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                                <td className="px-4 py-3">
                                    <div className="font-medium text-slate-900">{row.policy_number || 'Unknown'}</div>
                                    <div className="text-xs font-mono text-slate-400">{row.id.split('-')[0]}...</div>
                                </td>
                                <td className="px-4 py-3 text-slate-600">{row.carrier_name || row.carrier_id}</td>
                                <td className="px-4 py-3 text-slate-600">{row.agent_first_name} {row.agent_last_name}</td>
                                <td className="px-4 py-3">
                                    <span className={\`px-2 py-0.5 rounded text-xs font-medium border \${
                                        row.commission_status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                        row.commission_status === 'CHARGEBACK' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                        'bg-amber-50 text-amber-700 border-amber-100'
                                    }\`}>
                                        {row.commission_status}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-slate-500 text-xs">
                                    {row.commission_status_updated_at ? new Date(row.commission_status_updated_at).toLocaleString() : 'Never'}
                                </td>
                                <td className="px-4 py-3 text-right">
                                    <button onClick={() => setSelectedRecord(row)} className="text-blue-600 hover:text-blue-800 font-medium text-xs">
                                        Update Status
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {selectedRecord && (
                <UpdateCommissionStatusDrawer
                    record={selectedRecord}
                    onClose={() => setSelectedRecord(null)}
                    onRefresh={load}
                />
            )}
        </div>
    );
}`,

    'components/finance/UpdateCommissionStatusDrawer.tsx': `'use client';
import { useState } from 'react';
import toast from 'react-hot-toast';

export function UpdateCommissionStatusDrawer({ record, onClose, onRefresh }: { record: any, onClose: () => void, onRefresh: () => void }) {
    const [status, setStatus] = useState(record.commission_status);
    const [note, setNote] = useState('');
    const [reasonCode, setReasonCode] = useState('');
    const [amountImpact, setAmountImpact] = useState('');
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        if (!note.trim()) return toast.error('A note is required');
        if (status === 'CHARGEBACK' && !reasonCode) return toast.error('A reason code is required for chargebacks');

        setSaving(true);
        try {
            const res = await fetch('/api/admin/finance/commission-status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    policy_commission_id: record.id,
                    new_status: status,
                    note,
                    reason_code: status === 'CHARGEBACK' ? reasonCode : undefined,
                    amount_impact: amountImpact ? parseFloat(amountImpact) : undefined
                })
            });
            const d = await res.json();
            if (!d.ok) throw new Error(d.error);
            toast.success('Commission status updated');
            onRefresh();
            onClose();
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl border-l flex flex-col z-50">
            <div className="p-4 border-b flex justify-between items-center bg-slate-50">
                <h3 className="font-semibold text-slate-900">Update Commission Status</h3>
                <button onClick={onClose} className="text-slate-400 hover:text-slate-600">×</button>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
                <div className="bg-slate-50 p-3 rounded border text-sm text-slate-600">
                    <div><strong>Policy:</strong> {record.policy_number}</div>
                    <div><strong>Current Status:</strong> {record.commission_status}</div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">New Status</label>
                    <select className="w-full rounded-md border-slate-300 border p-2" value={status} onChange={e => setStatus(e.target.value)}>
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="CHARGEBACK">CHARGEBACK</option>
                    </select>
                </div>

                {status === 'CHARGEBACK' && (
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Chargeback Reason Code *</label>
                        <select className="w-full rounded-md border-slate-300 border p-2" value={reasonCode} onChange={e => setReasonCode(e.target.value)}>
                            <option value="">Select Reason...</option>
                            <option value="LAPSE">LAPSE</option>
                            <option value="NSF">NSF</option>
                            <option value="EARLY_CANCEL">EARLY_CANCEL</option>
                            <option value="CARRIER_REVERSAL">CARRIER_REVERSAL</option>
                            <option value="PREMIUM_NOT_TAKEN">PREMIUM_NOT_TAKEN</option>
                            <option value="OTHER">OTHER</option>
                        </select>
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Amount Impact (Optional)</label>
                    <input type="number" step="0.01" className="w-full rounded-md border-slate-300 border p-2" value={amountImpact} onChange={e => setAmountImpact(e.target.value)} placeholder="e.g. -150.00" />
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Operator Note *</label>
                    <textarea className="w-full rounded-md border-slate-300 border p-2 h-24" value={note} onChange={e => setNote(e.target.value)} placeholder="Required: Detail the reason for this manual status update..." />
                </div>
            </div>
            <div className="p-4 border-t bg-slate-50 flex justify-end gap-2">
                <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border rounded hover:bg-slate-50">Cancel</button>
                <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded hover:bg-slate-800 disabled:opacity-50">
                    {saving ? 'Saving...' : 'Save Audit Record & Update'}
                </button>
            </div>
        </div>
    );
}`,

    'components/finance/CommissionStatusHistoryTable.tsx': `'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function CommissionStatusHistoryTable() {
    const [data, setData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const searchParams = useSearchParams();

    useEffect(() => {
        setLoading(true);
        const query = searchParams.toString();
        const url = query ? \`/api/admin/finance/commission-status/history?\${query}\` : '/api/admin/finance/commission-status/history';
        fetch(url).then(r => r.json()).then(d => {
            setData(d.data || []);
            setLoading(false);
        });
    }, [searchParams]);

    if (loading) return <div className="h-64 bg-slate-50 border rounded-xl"></div>;

    return (
        <div className="bg-white border rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b">
                        <tr>
                            <th className="px-4 py-3 font-medium">Timestamp</th>
                            <th className="px-4 py-3 font-medium">Operator</th>
                            <th className="px-4 py-3 font-medium">Transition</th>
                            <th className="px-4 py-3 font-medium">Reason</th>
                            <th className="px-4 py-3 font-medium">Amount</th>
                            <th className="px-4 py-3 font-medium">Note</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {data.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50">
                                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{new Date(row.created_at).toLocaleString()}</td>
                                <td className="px-4 py-3 text-slate-700">{row.changed_by_email}</td>
                                <td className="px-4 py-3 font-medium">
                                    <span className="text-slate-400">{row.previous_status || 'NONE'}</span> &rarr; 
                                    <span className={\`ml-1 px-2 py-0.5 rounded text-xs border \${
                                        row.new_status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                                        row.new_status === 'CHARGEBACK' ? 'bg-rose-50 text-rose-700 border-rose-100' :
                                        'bg-amber-50 text-amber-700 border-amber-100'
                                    }\`}>{row.new_status}</span>
                                </td>
                                <td className="px-4 py-3 text-rose-700 text-xs font-mono">{row.reason_code || '-'}</td>
                                <td className="px-4 py-3 text-slate-600">{row.amount_impact ? \`$\${row.amount_impact}\` : '-'}</td>
                                <td className="px-4 py-3 text-slate-600 italic text-xs max-w-xs truncate" title={row.note}>"{row.note}"</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}`
};

for (const [filepath, content] of Object.entries(components)) {
    fs.mkdirSync(path.dirname(filepath), { recursive: true });
    fs.writeFileSync(filepath, content);
    console.log('Created ' + filepath);
}
