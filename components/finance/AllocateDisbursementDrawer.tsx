'use client';

import { useState } from 'react';
import { Loader2, ArrowRightLeft } from 'lucide-react';
import toast from 'react-hot-toast';

export function AllocateDisbursementDrawer({ disbursementId, maxAmount, onSuccess, batchItems = [] }: { disbursementId: string, maxAmount: number, onSuccess?: () => void, batchItems?: any[] }) {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSaving(true);
        const fd = new FormData(e.currentTarget);
        try {
            const res = await fetch(`/api/admin/finance/disbursements/${disbursementId}/allocate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    payout_batch_item_id: fd.get('payout_batch_item_id'),
                    amount: parseFloat(fd.get('amount') as string)
                })
            });
            const data = await res.json();
            if (data.ok) {
                toast.success('Disbursement allocated');
                setOpen(false);
                onSuccess?.();
            } else {
                toast.error(data.error?.message || 'Failed to allocate');
            }
        } catch (err) {
            toast.error('Network error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <button onClick={() => setOpen(true)} className="text-slate-400 hover:text-slate-200 px-3 py-1 text-xs border border-slate-700 rounded-lg flex items-center gap-1 bg-slate-800 shadow-sm transition-colors">
                <ArrowRightLeft className="w-3 h-3" /> Allocate
            </button>
            {open && (
                <div className="fixed inset-0 z-50 bg-black/60 flex justify-center items-center">
                    <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
                        <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/60">
                            <h2 className="font-semibold text-slate-200">Allocate Funds</h2>
                            <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-300 text-sm transition-colors">Close</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Select Payable Item</label>
                                <select name="payout_batch_item_id" required className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:border-slate-600 focus:ring-1 focus:ring-slate-600">
                                    <option value="">-- Select Item --</option>
                                    {batchItems.map(item => (
                                        <option key={item.id} value={item.id}>
                                            {item.payee_name} (${parseFloat(item.variance_amount).toLocaleString()} remaining)
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-300 mb-1">Amount to Allocate</label>
                                <input name="amount" type="number" step="0.01" max={maxAmount} required className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 placeholder-slate-500 focus:border-slate-600 focus:ring-1 focus:ring-slate-600" placeholder="0.00" defaultValue={maxAmount} />
                                <p className="text-xs text-slate-500 mt-1">Available to allocate: <span className="font-mono text-emerald-400">${maxAmount.toLocaleString()}</span></p>
                            </div>
                            <button disabled={saving} className="w-full bg-brand-navy text-white rounded-lg px-4 py-2 text-sm font-medium flex items-center justify-center gap-2 hover:bg-brand-navy/90 transition-colors disabled:opacity-50">
                                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                                Confirm Allocation
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
