'use client';

import React, { useState } from 'react';

export function CaseDetailDrawer({ applicationId, commissionId, onClose }: { applicationId: string, commissionId: string | null, onClose: () => void }) {
    const [status, setStatus] = useState('');
    const [note, setNote] = useState('');
    const [loading, setLoading] = useState(false);
    
    // For reconciliation
    const [reconStatus, setReconStatus] = useState('');
    const [confirmedAmount, setConfirmedAmount] = useState('');
    const [discrepancy, setDiscrepancy] = useState(false);

    const handleUpdateStatus = async () => {
        if (!status) return alert('Select a status');
        setLoading(true);
        try {
            const res = await fetch(`/api/operations/cases/${applicationId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, note })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message);
            alert('Status updated successfully');
            onClose();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateRecon = async () => {
        if (!commissionId) return alert('No commission record associated yet.');
        setLoading(true);
        try {
            const res = await fetch(`/api/operations/commissions/${commissionId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    reconciliation_status: reconStatus, 
                    confirmed_commission_amount: confirmedAmount ? parseFloat(confirmedAmount) : undefined,
                    has_discrepancy: discrepancy,
                    payment_notes: note
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message);
            alert('Reconciliation updated successfully');
            onClose();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-sm flex justify-end">
            <div className="w-full max-w-md bg-slate-900 h-full shadow-2xl flex flex-col transform transition-transform border-l border-slate-800">
                <div className="px-6 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-800">
                    <h3 className="text-lg font-medium text-slate-200">Case Workflow: {applicationId.substring(0,8)}...</h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold p-2 text-xl">&times;</button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-6 space-y-8">
                    {/* Case Status Section */}
                    <div className="space-y-4">
                        <h4 className="text-sm font-semibold text-slate-200 uppercase tracking-wide border-b pb-2">Case Status Workflow</h4>
                        <select 
                            value={status} 
                            onChange={e => setStatus(e.target.value)}
                            className="w-full text-sm p-2 border border-slate-800 rounded-md focus:ring-1 focus:ring-brand-navy"
                        >
                            <option value="">-- Select New Status --</option>
                            <option value="IN_UNDERWRITING">In Underwriting</option>
                            <option value="APPROVED">Approved</option>
                            <option value="ISSUED">Issued</option>
                            <option value="PLACED">Placed</option>
                            <option value="DECLINED">Declined</option>
                            <option value="CANCELLED">Cancelled</option>
                        </select>
                        <textarea 
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="Add a note for this workflow action..."
                            className="w-full text-sm p-2 border border-slate-800 rounded-md min-h-[80px]"
                        />
                        <button 
                            onClick={handleUpdateStatus} 
                            disabled={loading}
                            className="w-full bg-slate-800 text-white text-sm font-medium py-2 rounded-md hover:bg-slate-700"
                        >
                            Update Case Status
                        </button>
                    </div>

                    {/* Financial Ledger Section */}
                    <div className="space-y-4 pt-4">
                        <h4 className="text-sm font-semibold text-slate-200 uppercase tracking-wide border-b pb-2">Financial Ledger (Reconciliation)</h4>
                        {commissionId ? (
                            <>
                                <div className="text-xs text-brand-navy mb-2 font-mono bg-slate-100 p-2 rounded">Linked Ledger: {commissionId}</div>
                                <select 
                                    value={reconStatus} 
                                    onChange={e => setReconStatus(e.target.value)}
                                    className="w-full text-sm p-2 border border-slate-800 rounded-md focus:ring-1 focus:ring-brand-navy"
                                >
                                    <option value="">-- Select Recon Status --</option>
                                    <option value="PENDING">Pending</option>
                                    <option value="PAYMENT_CONFIRMED">Payment Confirmed</option>
                                    <option value="COMMISSION_CONFIRMED">Commission Confirmed</option>
                                    <option value="RECONCILIATION_NEEDED">Reconciliation Needed</option>
                                </select>
                                <input 
                                    type="number" 
                                    placeholder="Confirmed Amount ($)" 
                                    value={confirmedAmount}
                                    onChange={e => setConfirmedAmount(e.target.value)}
                                    className="w-full text-sm p-2 border border-slate-800 rounded-md"
                                />
                                <label className="flex items-center space-x-2 text-sm text-slate-300">
                                    <input 
                                        type="checkbox" 
                                        checked={discrepancy} 
                                        onChange={e => setDiscrepancy(e.target.checked)} 
                                        className="rounded border-slate-700 text-brand-navy"
                                    />
                                    <span>Flag Discrepancy</span>
                                </label>
                                <button 
                                    onClick={handleUpdateRecon} 
                                    disabled={loading}
                                    className="w-full bg-emerald-600 text-white text-sm font-medium py-2 rounded-md hover:bg-emerald-700"
                                >
                                    Update Financial Record
                                </button>
                            </>
                        ) : (
                            <div className="text-sm text-slate-500 italic p-4 bg-slate-800 border border-slate-800 rounded-md">
                                No policy/commission ledger is linked to this case yet.
                            </div>
                        )}
                    </div>

                    {/* Evidence Section */}
                    <div className="space-y-4 pt-4">
                        <h4 className="text-sm font-semibold text-slate-200 uppercase tracking-wide border-b pb-2">Evidence & Attachments</h4>
                        <button disabled className="w-full border-2 border-dashed border-slate-800 text-slate-400 py-6 rounded-md text-sm font-medium flex items-center justify-center">
                            Upload File (S3 Not Connected)
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
