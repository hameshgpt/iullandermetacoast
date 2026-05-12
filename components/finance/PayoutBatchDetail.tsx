'use client';

import { useState, useEffect } from 'react';
import { Loader2, DollarSign, AlertCircle, CheckCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';
import { RecordDisbursementDrawer } from './RecordDisbursementDrawer';
import { AllocateDisbursementDrawer } from './AllocateDisbursementDrawer';

export function PayoutBatchDetail({ batchId }: { batchId: string }) {
    const [batch, setBatch] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [approving, setApproving] = useState(false);

    const fetchBatch = () => {
        setLoading(true);
        fetch(`/api/admin/finance/payout-batches/${batchId}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) setBatch(data.data);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    };

    useEffect(() => fetchBatch(), [batchId]);

    const handleApprove = async () => {
        if (!confirm('Approve this batch for payment?')) return;
        setApproving(true);
        try {
            const res = await fetch(`/api/admin/finance/payout-batches/${batchId}/approve`, { method: 'POST' });
            const data = await res.json();
            if (data.ok) {
                toast.success('Batch approved successfully');
                fetchBatch();
            } else {
                toast.error(data.error?.message || 'Approval failed');
            }
        } catch (e) {
            toast.error('Network error');
        } finally {
            setApproving(false);
        }
    };

    if (loading) return <div className="p-12 flex justify-center"><Loader2 className="animate-spin w-8 h-8 text-slate-400" /></div>;
    if (!batch) return <div className="p-12 text-center text-slate-500">Batch not found</div>;

    const isApprovable = batch.status === 'DRAFT' || batch.status === 'PENDING_APPROVAL';

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-start">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">{batch.title}</h1>
                    <div className="flex items-center gap-2 mt-2">
                        <Badge>{batch.status}</Badge>
                        <span className="text-sm text-slate-500">{batch.batch_type} • Created by {batch.creator_first}</span>
                    </div>
                </div>
                {isApprovable && (
                    <button 
                        onClick={handleApprove}
                        disabled={approving || batch.items?.length === 0}
                        className="bg-slate-900 text-white px-4 py-2 rounded-md font-medium text-sm disabled:opacity-50 flex items-center gap-2"
                    >
                        {approving && <Loader2 className="w-4 h-4 animate-spin" />}
                        Approve Batch
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border rounded-xl p-6">
                    <div className="text-sm text-slate-500 mb-1">Total Expected</div>
                    <div className="text-3xl font-bold">${parseFloat(batch.items?.reduce((s:number, i:any)=>s+parseFloat(i.expected_amount), 0) || '0').toLocaleString()}</div>
                </div>
                <div className="bg-white border rounded-xl p-6">
                    <div className="text-sm text-slate-500 mb-1">Total Paid</div>
                    <div className="text-3xl font-bold text-emerald-600">${parseFloat(batch.items?.reduce((s:number, i:any)=>s+parseFloat(i.paid_amount), 0) || '0').toLocaleString()}</div>
                </div>
                <div className="bg-white border rounded-xl p-6">
                    <div className="text-sm text-slate-500 mb-1">Total Variance</div>
                    <div className="text-3xl font-bold text-rose-600">${parseFloat(batch.items?.reduce((s:number, i:any)=>s+parseFloat(i.variance_amount), 0) || '0').toLocaleString()}</div>
                </div>
            </div>

            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="p-4 border-b bg-slate-50 font-semibold">Payable Items</div>
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50/50 border-b text-slate-500">
                        <tr>
                            <th className="px-4 py-2">Payee</th>
                            <th className="px-4 py-2">Status</th>
                            <th className="px-4 py-2 text-right">Expected</th>
                            <th className="px-4 py-2 text-right">Approved</th>
                            <th className="px-4 py-2 text-right">Paid</th>
                            <th className="px-4 py-2 text-right">Variance</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {batch.items?.map((item: any) => (
                            <tr key={item.id}>
                                <td className="px-4 py-3 font-medium">{item.payee_name}</td>
                                <td className="px-4 py-3"><Badge variant="neutral">{item.status}</Badge></td>
                                <td className="px-4 py-3 text-right">${parseFloat(item.expected_amount).toLocaleString()}</td>
                                <td className="px-4 py-3 text-right">${parseFloat(item.approved_amount).toLocaleString()}</td>
                                <td className="px-4 py-3 text-right text-emerald-600">${parseFloat(item.paid_amount).toLocaleString()}</td>
                                <td className="px-4 py-3 text-right text-rose-600">${parseFloat(item.variance_amount).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            
            {batch.disbursements?.length > 0 && (
                <div className="bg-white border rounded-xl overflow-hidden">
                    <div className="p-4 border-b bg-slate-50 font-semibold flex justify-between items-center">
                        <span>Related Disbursements</span>
                        <RecordDisbursementDrawer batchId={batchId} onSuccess={fetchBatch} />
                    </div>
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50/50 border-b text-slate-500">
                            <tr>
                                <th className="px-4 py-2">Date</th>
                                <th className="px-4 py-2">Payee</th>
                                <th className="px-4 py-2">Method</th>
                                <th className="px-4 py-2">Status</th>
                                <th className="px-4 py-2 text-right">Amount</th>
                                <th className="px-4 py-2 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {batch.disbursements.map((d: any) => {
                                const totalAllocated = parseFloat(d.total_allocated || '0');
                                const gross = parseFloat(d.gross_amount);
                                const available = gross - totalAllocated;
                                return (
                                    <tr key={d.id}>
                                        <td className="px-4 py-3">{new Date(d.paid_at).toLocaleDateString()}</td>
                                        <td className="px-4 py-3">{d.paid_to_display_name}</td>
                                        <td className="px-4 py-3">{d.payment_method} {d.reference_number ? `(${d.reference_number})` : ''}</td>
                                        <td className="px-4 py-3"><Badge variant="neutral">{d.status}</Badge></td>
                                        <td className="px-4 py-3 text-right font-medium">${gross.toLocaleString()}</td>
                                        <td className="px-4 py-3 flex justify-end">
                                            {available > 0 && d.status !== 'VOIDED' && (
                                                <AllocateDisbursementDrawer 
                                                    disbursementId={d.id} 
                                                    maxAmount={available} 
                                                    batchItems={batch.items.filter((i:any) => parseFloat(i.variance_amount) > 0)}
                                                    onSuccess={fetchBatch} 
                                                />
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
