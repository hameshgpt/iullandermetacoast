'use client';
import { useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

export function CommissionStatusFilters({ isHistory = false }: { isHistory?: boolean }) {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    
    const [filters, setFilters] = useState<any>({});

    useEffect(() => {
        const current: any = {};
        searchParams.forEach((value, key) => {
            current[key] = value;
        });
        setFilters(current);
    }, [searchParams]);

    const handleChange = (k: string, v: string) => {
        const newFilters = { ...filters, [k]: v };
        if (!v) delete newFilters[k];
        setFilters(newFilters);

        const params = new URLSearchParams();
        for (const [key, value] of Object.entries(newFilters)) {
            if (value !== '' && value !== undefined) params.set(key, value as string);
        }
        router.push(`${pathname}?${params.toString()}`);
    };

    const inputClass = "w-full rounded-lg bg-slate-800 border-slate-700 border p-2 text-sm text-slate-200 placeholder-slate-500 focus:border-slate-600 focus:ring-1 focus:ring-slate-600 transition-colors";
    const labelClass = "block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1";

    return (
        <div className="bg-slate-900 p-4 rounded-2xl shadow-xl border border-slate-800 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-7 gap-4">
                <div>
                    <label className={labelClass}>Search</label>
                    <input type="text" placeholder="Policy # or ID..." className={inputClass} value={filters.search || ''} onChange={e => handleChange('search', e.target.value)} />
                </div>
                <div>
                    <label className={labelClass}>Status</label>
                    <select className={inputClass} value={filters.commission_status || ''} onChange={e => handleChange('commission_status', e.target.value)}>
                        <option value="">All Statuses</option>
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="CHARGEBACK">CHARGEBACK</option>
                    </select>
                </div>
                <div>
                    <label className={labelClass}>Chargeback Reason</label>
                    <select className={inputClass} value={filters.reason_code || ''} onChange={e => handleChange('reason_code', e.target.value)}>
                        <option value="">All Reasons</option>
                        <option value="LAPSE">LAPSE</option>
                        <option value="NSF">NSF</option>
                        <option value="EARLY_CANCEL">EARLY_CANCEL</option>
                        <option value="CARRIER_REVERSAL">CARRIER_REVERSAL</option>
                        <option value="PREMIUM_NOT_TAKEN">PREMIUM_NOT_TAKEN</option>
                        <option value="OTHER">OTHER</option>
                    </select>
                </div>
                <div>
                    <label className={labelClass}>Carrier ID</label>
                    <input type="text" placeholder="Carrier UUID" className={inputClass} value={filters.carrier_id || ''} onChange={e => handleChange('carrier_id', e.target.value)} />
                </div>
                <div>
                    <label className={labelClass}>Org ID</label>
                    <input type="text" placeholder="Organization UUID" className={inputClass} value={filters.organization_id || ''} onChange={e => handleChange('organization_id', e.target.value)} />
                </div>
                <div>
                    <label className={labelClass}>Agent ID</label>
                    <input type="text" placeholder="Agent UUID" className={inputClass} value={filters.agent_id || ''} onChange={e => handleChange('agent_id', e.target.value)} />
                </div>
                <div>
                    <label className={labelClass}>Updated Date</label>
                    <div className="flex space-x-1">
                        <input type="date" title="After" className="w-1/2 rounded-lg bg-slate-800 border-slate-700 border p-1 text-xs text-slate-200 focus:border-slate-600 focus:ring-1 focus:ring-slate-600" value={filters.created_after || ''} onChange={e => handleChange('created_after', e.target.value)} />
                        <input type="date" title="Before" className="w-1/2 rounded-lg bg-slate-800 border-slate-700 border p-1 text-xs text-slate-200 focus:border-slate-600 focus:ring-1 focus:ring-slate-600" value={filters.created_before || ''} onChange={e => handleChange('created_before', e.target.value)} />
                    </div>
                </div>
            </div>
        </div>
    );
}