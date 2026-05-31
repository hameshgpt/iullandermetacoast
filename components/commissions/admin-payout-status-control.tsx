'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { Clock } from 'lucide-react';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import toast from 'react-hot-toast';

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
    const [historyOpen, setHistoryOpen] = useState(false);
    const [historyData, setHistoryData] = useState<any[] | null>(null);
    const [loadingHistory, setLoadingHistory] = useState(false);
    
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

        if (isPaid) {
            const parsedAmt = parseFloat(paidAmt);
            if (isNaN(parsedAmt) || parsedAmt <= 0) {
                setErrorMsg('PAID transition requires a valid explicit positive paid_commission.');
                return;
            }
            if (!dateVal || dateVal.trim() === '') {
                setErrorMsg('PAID transition requires a valid explicit carrier_statement_date.');
                return;
            }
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
            toast.success(`Commission successfully updated to ${targetStatus}`);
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
                console.error('API 500 ERROR RAW:', errData);
                throw new Error(errData.message || errData.error || 'Failed to update status');
            }

            // Invalidate strictly bounds to natively trigger immediate dashboard and table recalcs inline.
            queryClient.invalidateQueries({ queryKey: queryKeys.commissions.all });
            queryClient.invalidateQueries({ queryKey: ['dashboards'] });
            return true;
        } catch (err: any) {
            toast.error(`Override Failed: ${err.message}`);
            return false;
        } finally {
            setIsUpdating(false);
        }
    };

    const fetchHistory = async () => {
        setHistoryOpen(true);
        if (historyData) return;
        setLoadingHistory(true);
        try {
            const res = await fetch(`/api/admin/commissions/${commissionId}/history`);
            if (res.ok) {
                const data = await res.json();
                setHistoryData(data.data || []);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingHistory(false);
        }
    };

    return (
        <div className="relative flex items-center gap-2 w-full max-w-[170px]">
            <select 
                title="Admin Override"
                value={currentStatus}
                onChange={handleSelectChange}
                disabled={isUpdating || currentStatus === 'CHARGEBACK'}
                className={`block w-[140px] rounded-md border-0 py-1.5 pl-3 pr-8 text-xs font-bold ring-1 ring-inset shadow-sm focus:ring-2 focus:ring-inset sm:leading-6
                    ${currentStatus === 'PAID' ? 'bg-emerald-950/30 text-emerald-400 ring-emerald-600/20 focus:ring-emerald-600' : ''}
                    ${currentStatus === 'POST_DATED' ? 'bg-amber-950/30 text-amber-300 ring-amber-600/20 focus:ring-amber-600' : ''}
                    ${currentStatus === 'PENDING' ? 'bg-slate-800 text-slate-200 ring-slate-700 focus:ring-slate-500' : ''}
                    ${currentStatus === 'CHARGEBACK' ? 'bg-rose-950/30 text-rose-400 ring-rose-600/20 opacity-80 cursor-not-allowed' : ''}
                `}
            >
                <option value="PENDING">PENDING</option>
                <option value="POST_DATED">POST_DATED</option>
                <option value="PAID">PAID</option>
                <option value="CHARGEBACK">CHARGEBACK</option>
            </select>
            
            <button 
                onClick={fetchHistory}
                title="View Audit History"
                className="p-1.5 text-slate-500 hover:text-brand-blue hover:bg-slate-800 rounded-md transition-colors shadow-sm ring-1 ring-inset ring-slate-700"
            >
                <Clock className="w-4 h-4" />
            </button>

            {/* Modal Enforcement */}
            {modalConfig.isOpen && (
                <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
                    <div className="bg-slate-900 rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-800">
                        <div className={`p-4 border-b ${isChargeback ? 'bg-rose-950/30 border-rose-800' : 'bg-slate-950/60 border-slate-800'}`}>
                            <h3 className={`font-bold text-lg ${isChargeback ? 'text-rose-300' : 'text-slate-100'}`}>
                                Transition to {targetStatus}
                            </h3>
                            <p className="text-xs text-slate-400 mt-1">
                                {isChargeback ? 'Warning: Moving to CHARGEBACK is terminal and heavily reduces ledger margins immediately.' : 'Fill in the metadata required to secure this block manually in the ledger.'}
                            </p>
                        </div>

                        <div className="p-6 space-y-4">
                            {errorMsg && <p className="text-xs font-bold text-rose-400 p-2 bg-rose-950/30 rounded italic">{errorMsg}</p>}

                            {isChargeback && (
                                <div>
                                    <label className="block text-sm font-semibold text-slate-100 mb-1">Required Reason / Note</label>
                                    <textarea 
                                        rows={3}
                                        className="w-full rounded-md bg-slate-800 border-slate-700 text-slate-200 text-sm focus:ring-rose-500 shadow-sm placeholder-slate-500"
                                        placeholder="e.g. Reversed by internal carrier block..."
                                        value={reason}
                                        onChange={e => setReason(e.target.value)}
                                    />
                                </div>
                            )}

                            {(isPaid || isChargeback || targetStatus === 'POST_DATED') && !isChargeback && (
                                <div>
                                    <label className="block text-sm font-semibold text-slate-100 mb-1">Optional Note</label>
                                    <input 
                                        type="text"
                                        className="w-full rounded-md bg-slate-800 border-slate-700 text-slate-200 text-sm focus:ring-brand-navy shadow-sm placeholder-slate-500"
                                        placeholder="Internal memo"
                                        value={reason}
                                        onChange={e => setReason(e.target.value)}
                                    />
                                </div>
                            )}

                            {isPaid && (
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-100 mb-1">Paid Amount ($)</label>
                                        <input 
                                            type="number"
                                            className="w-full rounded-md bg-slate-800 border-slate-700 text-slate-200 text-sm shadow-sm placeholder-slate-500"
                                            value={paidAmt}
                                            onChange={e => setPaidAmt(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-slate-100 mb-1">Statement Date</label>
                                        <input 
                                            type="date"
                                            className="w-full rounded-md bg-slate-800 border-slate-700 text-slate-200 text-sm shadow-sm"
                                            value={dateVal}
                                            onChange={e => setDateVal(e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-slate-800 flex justify-end gap-3 bg-slate-950/60">
                            <button 
                                onClick={() => setModalConfig({ isOpen: false, targetStatus: '' })}
                                className="px-4 py-2 font-semibold text-slate-300 hover:bg-slate-800 rounded-md transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={commitModalChange}
                                disabled={isUpdating || (isChargeback && !reason.trim()) || (isPaid && (isNaN(parseFloat(paidAmt)) || parseFloat(paidAmt) <= 0 || !dateVal.trim()))}
                                className={`px-4 py-2 font-bold text-white rounded-md transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed
                                    ${isChargeback ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-navy hover:bg-slate-700'}
                                `}
                            >
                                {isUpdating ? 'Committing...' : 'Confirm Status Update'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* History Presentation Timeline Modal */}
            {historyOpen && (
                <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
                    <div className="bg-slate-900 rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[85vh] border border-slate-800">
                        <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-lg text-slate-100 flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-brand-blue"/> Payout Audit History
                                </h3>
                                <p className="text-xs text-slate-400 mt-0.5">Chronological timeline of all payout state overrides reliably.</p>
                            </div>
                        </div>
                        <div className="p-4 overflow-y-auto flex-1 bg-slate-900/50">
                            {loadingHistory ? (
                                <p className="text-sm font-semibold text-slate-400 p-4 text-center">Loading audit log...</p>
                            ) : historyData && historyData.length > 0 ? (
                                <div className="space-y-4">
                                    {historyData.map((node: any, i) => (
                                        <div key={node.id} className="relative pl-6 pb-4 border-l-2 border-slate-700 last:border-transparent last:pb-0">
                                            <div className="absolute w-3 h-3 bg-brand-navy rounded-full -left-[7px] top-1.5 ring-4 ring-slate-900" />
                                            <p className="text-xs font-bold text-slate-400 mb-1">{format(new Date(node.timestamp), "MMM d, yyyy h:mm a")}</p>
                                            <div className="bg-slate-800 p-3 rounded-lg border border-slate-700 shadow-sm">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Badge variant={
                                                        node.new_status === 'CHARGEBACK' || node.new_status === 'REJECTED' ? 'issue' : 
                                                        node.new_status === 'PAID' ? 'active' :
                                                        node.new_status === 'POST_DATED' || node.new_status === 'PENDING' ? 'pending' :
                                                        node.new_status === 'NEEDS_REVIEW' ? 'review' :
                                                        'neutral'
                                                    }>{node.new_status}</Badge>
                                                    <span className="text-[11px] font-semibold text-slate-500">from {node.old_status}</span>
                                                </div>
                                                <p className="text-sm font-medium text-slate-200 leading-snug">
                                                    {node.reason ? `"${node.reason}"` : <span className="italic text-slate-500">No reason provided</span>}
                                                </p>
                                                {node.paid_commission_update !== null && (
                                                    <p className="text-xs font-semibold text-emerald-400 mt-2">
                                                        Amount: ${Number(node.paid_commission_update).toFixed(2)}
                                                    </p>
                                                )}
                                                <p className="text-[10px] uppercase font-bold tracking-widest text-slate-500 mt-3 pt-2 border-t border-slate-700 flex items-center justify-between">
                                                    <span>By {node.changed_by}</span>
                                                    {node.is_manual_override && <span className="text-amber-300 bg-amber-950/30 px-1.5 py-0.5 rounded">Manual</span>}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm font-semibold text-slate-400 p-4 text-center">No audit history found for this commission.</p>
                            )}
                        </div>
                        <div className="p-4 border-t border-slate-800 bg-slate-900">
                            <button 
                                onClick={() => setHistoryOpen(false)}
                                className="w-full px-4 py-2 font-bold text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors"
                            >
                                Close Document
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
