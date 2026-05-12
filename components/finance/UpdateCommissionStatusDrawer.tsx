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
}