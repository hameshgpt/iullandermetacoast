'use client';

import { useState, useEffect } from 'react';
import { RecordDisbursementDrawer } from '@/components/finance/RecordDisbursementDrawer';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';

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
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Disbursements</h1>
                    <p className="text-muted-foreground mt-2">
                        Record and track actual money movement.
                    </p>
                </div>
                <RecordDisbursementDrawer onSuccess={loadData} />
            </div>
            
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
