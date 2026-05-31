'use client';

import { useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

export function RecordDisbursementDrawer({ onSuccess, batchId }: { onSuccess?: () => void, batchId?: string }) {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSaving(true);
        const fd = new FormData(e.currentTarget);
        try {
            const res = await fetch('/api/admin/finance/disbursements', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    payout_batch_id: batchId || undefined,
                    payment_method: fd.get('payment_method'),
                    reference_number: fd.get('reference_number'),
                    paid_to_name: fd.get('paid_to_name'),
                    gross_amount: parseFloat(fd.get('gross_amount') as string),
                    paid_at: fd.get('paid_at'),
                    notes: fd.get('notes')
                })
            });
            const data = await res.json();
            if (data.ok) {
                toast.success('Disbursement recorded');
                setOpen(false);
                onSuccess?.();
            } else {
                toast.error(data.error?.message || 'Failed to record');
            }
        } catch (err) {
            toast.error('Network error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <button onClick={() => setOpen(true)} className="bg-slate-900 text-white px-4 py-2 rounded-md font-medium text-sm flex items-center gap-2">
                <Plus className="w-4 h-4" /> Record External Payment
            </button>
            {open && (
                <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
                    <div className="w-full max-w-md bg-white h-full shadow-xl overflow-y-auto">
                        <div className="p-6 border-b flex justify-between items-center">
                            <h2 className="text-xl font-semibold">Record Disbursement</h2>
                            <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-900">Close</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Payee Name</label>
                                <input name="paid_to_name" required className="w-full border rounded-md px-3 py-2" placeholder="Jane Doe" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Gross Amount</label>
                                <input name="gross_amount" type="number" step="0.01" required className="w-full border rounded-md px-3 py-2" placeholder="1000.00" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Payment Method</label>
                                <select name="payment_method" required className="w-full border rounded-md px-3 py-2">
                                    <option value="ACH">ACH</option>
                                    <option value="WIRE">Wire Transfer</option>
                                    <option value="CHECK">Check</option>
                                    <option value="INTERNAL_TRANSFER">Internal Transfer</option>
                                    <option value="MANUAL">Manual</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Reference Number</label>
                                <input name="reference_number" className="w-full border rounded-md px-3 py-2" placeholder="Check # or Tx ID" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Date Paid</label>
                                <input name="paid_at" type="date" required className="w-full border rounded-md px-3 py-2" defaultValue={new Date().toISOString().split('T')[0]} />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Notes</label>
                                <textarea name="notes" className="w-full border rounded-md px-3 py-2" rows={3}></textarea>
                            </div>
                            <button disabled={saving} className="w-full bg-slate-900 text-white rounded-md px-4 py-2 font-medium flex items-center justify-center gap-2">
                                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                                Save Record
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
