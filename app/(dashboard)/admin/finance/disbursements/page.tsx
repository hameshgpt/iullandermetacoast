'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { RecordDisbursementDrawer } from '@/components/finance/RecordDisbursementDrawer';
import { Badge } from '@/components/ui/badge';
import { Loader2, ArrowLeft, Info } from 'lucide-react';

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
            <div>
                <div className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                    <Link href="/admin/payroll" className="text-brand-accent hover:underline">Payroll</Link>
                    <span>/</span>
                    <span className="text-slate-700">Disbursements</span>
                </div>
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Disbursements</h1>
                        <p className="text-muted-foreground mt-2">
                            Track agent payments recorded from external bank transactions.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Link
                            href="/admin/payroll"
                            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition-colors"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Back to Payroll
                        </Link>
                        <RecordDisbursementDrawer onSuccess={loadData} />
                    </div>
                </div>
            </div>

            <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-700">
                <Info className="h-4 w-4 mt-0.5 shrink-0" />
                <span>Payments shown here were recorded from external bank activity. The CRM does not move money.</span>
            </div>

            {!loading && disbursements.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                        <div className="text-xs text-blue-600 font-medium uppercase tracking-wider">Total Disbursed</div>
                        <div className="text-xl font-bold text-blue-700 mt-1">${disbursements.reduce((s: number, d: any) => s + parseFloat(d.gross_amount || 0), 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                        <div className="text-xs text-slate-600 font-medium uppercase tracking-wider">Count</div>
                        <div className="text-xl font-bold text-slate-700 mt-1">{disbursements.length}</div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                        <div className="text-xs text-emerald-600 font-medium uppercase tracking-wider">Fully Allocated</div>
                        <div className="text-xl font-bold text-emerald-700 mt-1">{disbursements.filter((d: any) => parseFloat(d.total_allocated || 0) >= parseFloat(d.gross_amount || 0)).length}</div>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                        <div className="text-xs text-amber-600 font-medium uppercase tracking-wider">Unallocated</div>
                        <div className="text-xl font-bold text-amber-700 mt-1">{disbursements.filter((d: any) => parseFloat(d.total_allocated || 0) < parseFloat(d.gross_amount || 0)).length}</div>
                    </div>
                </div>
            )}
            
            <div className="bg-white border rounded-xl overflow-hidden">
                <div className="p-4 border-b bg-slate-50 font-semibold flex justify-between items-center">
                    <span>All Disbursements</span>
                </div>
                {loading ? (
                    <div className="p-12 flex justify-center"><Loader2 className="animate-spin text-slate-400 w-8 h-8" /></div>
                ) : (
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50/50 border-b text-slate-500">
                            <tr>
                                <th className="px-4 py-2">Date</th>
                                <th className="px-4 py-2">Payee</th>
                                <th className="px-4 py-2">Method</th>
                                <th className="px-4 py-2">Status</th>
                                <th className="px-4 py-2 text-right">Amount</th>
                                <th className="px-4 py-2 text-right">Allocated</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {disbursements.length === 0 && (
                                <tr><td colSpan={6} className="text-center p-8 text-slate-500">No disbursements recorded yet.</td></tr>
                            )}
                            {disbursements.map((d: any) => (
                                <tr key={d.id} className="hover:bg-slate-50">
                                    <td className="px-4 py-3">{new Date(d.paid_at).toLocaleDateString()}</td>
                                    <td className="px-4 py-3 font-medium">{d.paid_to_display_name}</td>
                                    <td className="px-4 py-3">{d.payment_method} {d.reference_number ? `(${d.reference_number})` : ''}</td>
                                    <td className="px-4 py-3"><Badge variant="neutral">{d.status}</Badge></td>
                                    <td className="px-4 py-3 text-right font-bold">${parseFloat(d.gross_amount).toLocaleString()}</td>
                                    <td className="px-4 py-3 text-right text-emerald-600">${parseFloat(d.total_allocated || 0).toLocaleString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
