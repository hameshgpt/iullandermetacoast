'use client';
import { useEffect, useState } from 'react';
import { Activity, Briefcase, DollarSign, Database, AlertCircle } from 'lucide-react';

export function ExceptionOverviewCards() {
    const [data, setData] = useState<any>(null);
    useEffect(() => {
        fetch('/api/admin/ops/exceptions/overview').then(r => r.json()).then(d => setData(d.data));
    }, []);

    if (!data) return <div className="h-24 bg-slate-100 rounded-xl animate-pulse"></div>;

    const cards = [
        { label: 'Case Exceptions', val: data.case_exceptions_count, icon: Briefcase, color: 'text-blue-600' },
        { label: 'Payout Exceptions', val: data.payout_exceptions_count, icon: DollarSign, color: 'text-emerald-400' },
        { label: 'Job Exceptions', val: data.job_exceptions_count, icon: Activity, color: 'text-purple-600' },
        { label: 'Integrity Exceptions', val: data.integrity_exceptions_count, icon: Database, color: 'text-amber-300' }
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {cards.map(c => (
                <div key={c.label} className="bg-slate-900 border rounded-xl p-5 flex items-center justify-between shadow-xl">
                    <div>
                        <p className="text-sm font-medium text-slate-500">{c.label}</p>
                        <p className="text-2xl font-bold text-slate-100 mt-1">{c.val}</p>
                    </div>
                    <div className={`p-3 bg-slate-800 rounded-lg ${c.color}`}>
                        <c.icon className="w-5 h-5" />
                    </div>
                </div>
            ))}
        </div>
    );
}