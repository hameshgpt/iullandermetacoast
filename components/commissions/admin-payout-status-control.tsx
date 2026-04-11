'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';

interface AdminPayoutStatusControlProps {
    commissionId: string;
    currentStatus: string;
    currentPaid: number | null;
    currentDate: string | null;
}

export function AdminPayoutStatusControl({ commissionId, currentStatus, currentPaid, currentDate }: AdminPayoutStatusControlProps) {
    const queryClient = useQueryClient();
    const [isUpdating, setIsUpdating] = useState(false);
    const [modalConfig, setModalConfig] = useState<{isOpen: boolean, targetStatus: string}>({ isOpen: false, targetStatus: '' });
    
    // Modal Context State
    const [reason, setReason] = useState('');
    const [paidAmt, setPaidAmt] = useState(currentPaid?.toString() || '');
    const [dateVal, setDateVal] = useState(currentDate ? new Date(currentDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    const [errorMsg, setErrorMsg] = useState('');

    const targetStatus = modalConfig.targetStatus;
    const isChargeback = targetStatus === 'CHARGEBACK';
    const isPaid = targetStatus === 'PAID';

    const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const val = e.target.value;
        if (val === currentStatus) return;
        
        if (val === 'CHARGEBACK' || val === 'PAID' || val === 'POST_DATED') {
            setModalConfig({ isOpen: true, targetStatus: val });
        } else {
            // Pending has no required fields, but is usually blocked if moving backwards
            executeStatusChange(val, {});
        }
    };

    const commitModalChange = async () => {
        setErrorMsg('');
        if (isChargeback && !reason.trim()) {
            setErrorMsg('A reason is absolutely required to process a Chargeback.');
            return;
        }

        const payload: any = { status: targetStatus, reason };
        if (isPaid) {
            payload.paid_commission = parseFloat(paidAmt) || 0;
            payload.carrier_statement_date = dateVal;
        }

        const success = await executeStatusChange(targetStatus, payload);
        if (success) {
            setModalConfig({ isOpen: false, targetStatus: '' });
            setReason('');
        }
    };

    const executeStatusChange = async (newStatus: string, payloadParams: any) => {
        setIsUpdating(true);
        try {
            const res = await fetch(`/api/admin/commissions/${commissionId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus, ...payloadParams })
            });
            
            if (!res.ok) {
                const errData = await res.json();
                throw new Error(errData.error || 'Failed to update status');
            }

            // Invalidate strictly bounds to natively trigger immediate dashboard and table recalcs inline.
            queryClient.invalidateQueries({ queryKey: queryKeys.commissions.base });
            queryClient.invalidateQueries({ queryKey: queryKeys.dashboards.base });
            return true;
        } catch (err: any) {
            alert(`Override Failed: ${err.message}`);
            return false;
        } finally {
            setIsUpdating(false);
        }
    };

    return (
        <div className="relative inline-block w-full max-w-[140px]">
            <select 
                title="Admin Override"
                value={currentStatus}
                onChange={handleSelectChange}
                disabled={isUpdating || currentStatus === 'CHARGEBACK'}
                className={`block w-full rounded-md border-0 py-1.5 pl-3 pr-8 text-xs font-bold ring-1 ring-inset focus:ring-2 focus:ring-inset sm:leading-6
                    ${currentStatus === 'PAID' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 focus:ring-emerald-600' : ''}
                    ${currentStatus === 'POST_DATED' ? 'bg-amber-50 text-amber-700 ring-amber-600/20 focus:ring-amber-600' : ''}
                    ${currentStatus === 'PENDING' ? 'bg-slate-50 text-slate-700 ring-slate-300 focus:ring-slate-500' : ''}
                    ${currentStatus === 'CHARGEBACK' ? 'bg-rose-50 text-rose-700 ring-rose-600/20 opacity-80 cursor-not-allowed' : ''}
                `}
            >
                <option value="PENDING">PENDING</option>
                <option value="POST_DATED">POST_DATED</option>
                <option value="PAID">PAID</option>
                <option value="CHARGEBACK">CHARGEBACK</option>
            </select>

            {/* Modal Enforcement */}
            {modalConfig.isOpen && (
                <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        <div className={`p-4 border-b ${isChargeback ? 'bg-rose-50 border-rose-100' : 'bg-slate-50 border-slate-100'}`}>
                            <h3 className={`font-bold text-lg ${isChargeback ? 'text-rose-800' : 'text-slate-900'}`}>
                                Transition to {targetStatus}
                            </h3>
                            <p className="text-xs text-slate-500 mt-1">
                                {isChargeback ? 'Warning: Moving to CHARGEBACK is terminal and heavily reduces ledger margins immediately.' : 'Fill in the metadata required to secure this block manually in the ledger.'}
                            </p>
                        </div>

                        <div className="p-6 space-y-4">
                            {errorMsg && <p className="text-xs font-bold text-rose-600 p-2 bg-rose-50 rounded italic">{errorMsg}</p>}

                            {isChargeback && (
                                <div>
                                    <label className="block text-sm font-semibold text-slate-900 mb-1">Required Reason / Note</label>
                                    <textarea 
                                        rows={3}
                                        className="w-full rounded-md border-slate-300 text-sm focus:ring-rose-500 shadow-sm"
                                        placeholder="e.g. Reversed by internal carrier block..."
                                        value={reason}
                                        onChange={e => setReason(e.target.value)}
                                    />
                                </div>
                            )}

                            {(isPaid || isChargeback || targetStatus === 'POST_DATED') && !isChargeback && (
                                <div>
                                    <label className="block text-sm font-semibold text-slate-900 mb-1">Optional Note</label>
                                    <input 
                                        type="text"
                                        className="w-full rounded-md border-slate-300 text-sm focus:ring-brand-navy shadow-sm"
                                        placeholder="Internal memo"
                                        value={reason}
                                        onChange={e => setReason(e.target.value)}
                                    />
                                </div>
                            )}

                            {isPaid && (
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-900 mb-1">Paid Amount ($)</label>
                                        <input 
                                            type="number"
                                            className="w-full rounded-md border-slate-300 text-sm shadow-sm"
                                            value={paidAmt}
                                            onChange={e => setPaidAmt(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-900 mb-1">Statement Date</label>
                                        <input 
                                            type="date"
                                            className="w-full rounded-md border-slate-300 text-sm shadow-sm"
                                            value={dateVal}
                                            onChange={e => setDateVal(e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
                            <button 
                                onClick={() => setModalConfig({ isOpen: false, targetStatus: '' })}
                                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-200 rounded-md transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={commitModalChange}
                                disabled={isUpdating}
                                className={`px-4 py-2 font-bold text-white rounded-md transition-colors shadow-sm
                                    ${isChargeback ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-navy hover:bg-brand-slate'}
                                `}
                            >
                                {isUpdating ? 'Committing...' : 'Confirm Pipeline Transit'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
