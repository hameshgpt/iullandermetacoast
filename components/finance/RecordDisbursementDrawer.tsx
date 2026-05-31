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

    const inputClass = "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 placeholder-slate-500 focus:border-slate-600 focus:ring-1 focus:ring-slate-600 transition-colors";
    const labelClass = "block text-sm font-medium text-slate-300 mb-1";

    return (
        <>
            <button onClick={() => setOpen(true)} className="bg-brand-navy text-white px-4 py-2 rounded-lg font-medium text-sm flex items-center gap-2 hover:bg-brand-navy/90 transition-colors">
                <Plus className="w-4 h-4" /> Record External Payment
            </button>
            {open && (
                <div className="fixed inset-0 z-50 bg-black/60 flex justify-end">
                    <div className="w-full max-w-md bg-slate-900 h-full shadow-2xl overflow-y-auto border-l border-slate-800">
                        <div className="p-6 border-b border-slate-800 flex justify-between items-center bg-slate-950/60">
                            <h2 className="text-xl font-semibold text-slate-100">Record Disbursement</h2>
                            <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-300 transition-colors">Close</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className={labelClass}>Payee Name</label>
                                <input name="paid_to_name" required className={inputClass} placeholder="Jane Doe" />
                            </div>
                            <div>
                                <label className={labelClass}>Gross Amount</label>
                                <input name="gross_amount" type="number" step="0.01" required className={inputClass} placeholder="1000.00" />
                            </div>
                            <div>
                                <label className={labelClass}>Payment Method</label>
                                <select name="payment_method" required className={inputClass}>
                                    <option value="ACH">ACH</option>
                                    <option value="WIRE">Wire Transfer</option>
                                    <option value="CHECK">Check</option>
                                    <option value="INTERNAL_TRANSFER">Internal Transfer</option>
                                    <option value="MANUAL">Manual</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className={labelClass}>Reference Number</label>
                                <input name="reference_number" className={inputClass} placeholder="Check # or Tx ID" />
                            </div>
                            <div>
                                <label className={labelClass}>Date Paid</label>
                                <input name="paid_at" type="date" required className={inputClass} defaultValue={new Date().toISOString().split('T')[0]} />
                            </div>
                            <div>
                                <label className={labelClass}>Notes</label>
                                <textarea name="notes" className={inputClass} rows={3}></textarea>
                            </div>
                            <button disabled={saving} className="w-full bg-brand-navy text-white rounded-lg px-4 py-2 font-medium flex items-center justify-center gap-2 hover:bg-brand-navy/90 transition-colors disabled:opacity-50">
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
