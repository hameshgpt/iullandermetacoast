'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { RecordDisbursementDrawer } from '@/components/finance/RecordDisbursementDrawer';
import { StatusBadge } from '@/components/ui/status-badge';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Loader2, Info } from 'lucide-react';

export default function DisbursementsPage() {
    const [disbursements, setDisbursements] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const loadData = () => {
        setLoading(true);
        fetch('/api/admin/finance/disbursements')
            .then(res => res.json())
            .then(data => {
                if (data.ok) setDisbursements(data.data.disbursements || []);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    };

    useEffect(() => loadData(), []);

    return (
        <div className="p-6 max-w-[1400px] mx-auto space-y-6">
            <BreadcrumbBack href="/admin/payroll" label="Back to Payroll" />

            <div>
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight text-slate-100">Disbursements</h1>
                        <p className="text-slate-400 mt-2">
                            Track agent payments recorded from external bank transactions.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <RecordDisbursementDrawer onSuccess={loadData} />
                    </div>
                </div>
            </div>

            <div className="flex items-start gap-2 bg-blue-950/40 border border-blue-800/50 rounded-lg px-4 py-3 text-sm text-blue-300">
                <Info className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Payments shown here were recorded from external bank activity. The CRM does not move money.</span>
            </div>

            {!loading && disbursements.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-slate-900 border border-blue-800/50 rounded-xl p-5 shadow-xl">
                        <div className="text-xs text-blue-400 font-semibold uppercase tracking-wider">Total Disbursed</div>
                        <div className="text-xl font-bold text-blue-400 mt-1 font-mono">${disbursements.reduce((s: number, d: any) => s + parseFloat(d.gross_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-xl">
                        <div className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Count</div>
                        <div className="text-xl font-bold text-slate-200 mt-1">{disbursements.length}</div>
                    </div>
                    <div className="bg-slate-900 border border-emerald-800/50 rounded-xl p-5 shadow-xl">
                        <div className="text-xs text-emerald-400 font-semibold uppercase tracking-wider">Fully Allocated</div>
                        <div className="text-xl font-bold text-emerald-400 mt-1">{disbursements.filter((d: any) => parseFloat(d.total_allocated || 0) >= parseFloat(d.gross_amount || 0)).length}</div>
                    </div>
                    <div className="bg-slate-900 border border-amber-800/50 rounded-xl p-5 shadow-xl">
                        <div className="text-xs text-amber-300 font-semibold uppercase tracking-wider">Unallocated</div>
                        <div className="text-xl font-bold text-amber-300 mt-1">{disbursements.filter((d: any) => parseFloat(d.total_allocated || 0) < parseFloat(d.gross_amount || 0)).length}</div>
                    </div>
                </div>
            )}
            
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
                <div className="p-4 border-b border-slate-800 bg-slate-950/60 font-semibold text-slate-200 flex justify-between items-center">
                    <span>All Disbursements</span>
                </div>
                {loading ? (
                    <div className="p-12 flex justify-center"><Loader2 className="animate-spin text-slate-500 w-8 h-8" /></div>
                ) : (
                    <div className="overflow-hidden border-t border-slate-800">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-950/60 border-b border-slate-800">
                                <tr>
                                    <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Date</th>
                                    <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Payee</th>
                                    <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Method</th>
                                    <th className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Amount</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Allocated</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                                {disbursements.length === 0 && (
                                    <tr><td colSpan={6} className="text-center p-8 text-slate-500">No disbursements recorded yet.</td></tr>
                                )}
                                {disbursements.map((d: any) => (
                                    <tr key={d.id} className="hover:bg-slate-800/40 transition-colors">
                                        <td className="px-4 py-3 text-slate-300">{new Date(d.paid_at).toLocaleDateString()}</td>
                                        <td className="px-4 py-3 font-medium text-slate-200">{d.paid_to_display_name}</td>
                                        <td className="px-4 py-3 text-slate-400">{d.payment_method} {d.reference_number ? `(${d.reference_number})` : ''}</td>
                                        <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                                        <td className="px-4 py-3 text-right font-bold text-slate-200 font-mono">${parseFloat(d.gross_amount).toLocaleString()}</td>
                                        <td className="px-4 py-3 text-right text-emerald-400 font-mono">${parseFloat(d.total_allocated || 0).toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
