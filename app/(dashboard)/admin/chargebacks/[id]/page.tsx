'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { ChargebackEntryTable } from '@/components/chargebacks/ChargebackEntryTable';

export default function AdminChargebackDetail() {
    const params = useParams();
    const [caseData, setCaseData] = useState<any>(null);

    useEffect(() => {
        fetch('/api/admin/chargebacks/' + params.id).then(r => r.json()).then(d => { if(d.ok) setCaseData(d.data); });
    }, [params.id]);

    if (!caseData) return <div className="p-6 text-slate-400">Loading...</div>;

    return (
        <div className="p-6">
            <h1 className="text-2xl font-bold mb-2 text-slate-100">Chargeback Case {caseData.reason_code}</h1>
            <p className="text-slate-400 mb-6">Status: {caseData.status} | Agent: {caseData.agent_name}</p>
            
            <div className="grid grid-cols-3 gap-4 mb-8 bg-slate-900 p-4 rounded-2xl shadow-xl border border-slate-800">
                <div><span className="text-slate-400">Reversals:</span> <span className="text-rose-400 font-bold font-mono">${(Number(caseData.total_reversal_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-slate-400">Recovered:</span> <span className="text-emerald-400 font-bold font-mono">${(Number(caseData.total_recovered_amount)||0).toLocaleString()}</span></div>
                <div><span className="text-slate-400">Outstanding:</span> <span className="font-bold text-amber-300 font-mono">${(Number(caseData.outstanding_chargeback_amount)||0).toLocaleString()}</span></div>
            </div>

            <h2 className="text-xl font-bold mb-4 text-slate-200">Ledger Entries</h2>
            <ChargebackEntryTable data={caseData.entries || []} />
        </div>
    );
}