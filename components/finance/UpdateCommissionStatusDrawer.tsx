'use client';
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
            if (!d.ok) throw new Error(d.error || 'Failed to update');
            toast.success('Commission status updated');
            onRefresh();
            onClose();
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setSaving(false);
        }
    };

    const inputClass = "w-full rounded-lg bg-slate-800 border-slate-700 border p-2 text-slate-200 placeholder-slate-500 focus:border-slate-600 focus:ring-1 focus:ring-slate-600 transition-colors";
    const labelClass = "block text-sm font-medium text-slate-300 mb-1";

    return (
        <div className="fixed inset-y-0 right-0 w-full max-w-md bg-slate-900 shadow-2xl border-l border-slate-800 flex flex-col z-50">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950/60">
                <h3 className="font-semibold text-slate-100">Update Commission Status</h3>
                <button onClick={onClose} className="text-slate-500 hover:text-slate-300 transition-colors">×</button>
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-4">
                <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700 text-sm text-slate-300">
                    <div><strong className="text-slate-200">Policy:</strong> {record.policy_number}</div>
                    <div><strong className="text-slate-200">Current Status:</strong> {record.commission_status}</div>
                </div>

                <div>
                    <label className={labelClass}>New Status</label>
                    <select className={inputClass} value={status} onChange={e => setStatus(e.target.value)}>
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="CHARGEBACK">CHARGEBACK</option>
                    </select>
                </div>

                {status === 'CHARGEBACK' && (
                    <div>
                        <label className={labelClass}>Chargeback Reason Code *</label>
                        <select className={inputClass} value={reasonCode} onChange={e => setReasonCode(e.target.value)}>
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
                    <label className={labelClass}>Amount Impact (Optional)</label>
                    <input type="number" step="0.01" className={inputClass} value={amountImpact} onChange={e => setAmountImpact(e.target.value)} placeholder="e.g. -150.00" />
                </div>

                <div>
                    <label className={labelClass}>Operator Note *</label>
                    <textarea className={`${inputClass} h-24`} value={note} onChange={e => setNote(e.target.value)} placeholder="Required: Detail the reason for this manual status update..." />
                </div>
            </div>
            <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex justify-end gap-2">
                <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-300 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors">Cancel</button>
                <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-brand-navy rounded-lg hover:bg-brand-navy/90 disabled:opacity-50 transition-colors">
                    {saving ? 'Saving...' : 'Save Audit Record & Update'}
                </button>
            </div>
        </div>
    );
}