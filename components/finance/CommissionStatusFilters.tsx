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

    return (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-7 gap-4">
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Search</label>
                    <input type="text" placeholder="Policy # or ID..." className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.search || ''} onChange={e => handleChange('search', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                    <select className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.commission_status || ''} onChange={e => handleChange('commission_status', e.target.value)}>
                        <option value="">All Statuses</option>
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="CHARGEBACK">CHARGEBACK</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Chargeback Reason</label>
                    <select className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.reason_code || ''} onChange={e => handleChange('reason_code', e.target.value)}>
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
                    <label className="block text-xs font-medium text-slate-700 mb-1">Carrier ID</label>
                    <input type="text" placeholder="Carrier UUID" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.carrier_id || ''} onChange={e => handleChange('carrier_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Org ID</label>
                    <input type="text" placeholder="Organization UUID" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.organization_id || ''} onChange={e => handleChange('organization_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Agent ID</label>
                    <input type="text" placeholder="Agent UUID" className="w-full rounded-md border-slate-300 border p-2 text-sm" value={filters.agent_id || ''} onChange={e => handleChange('agent_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Updated Date</label>
                    <div className="flex space-x-1">
                        <input type="date" title="After" className="w-1/2 rounded-md border-slate-300 border p-1 text-xs" value={filters.created_after || ''} onChange={e => handleChange('created_after', e.target.value)} />
                        <input type="date" title="Before" className="w-1/2 rounded-md border-slate-300 border p-1 text-xs" value={filters.created_before || ''} onChange={e => handleChange('created_before', e.target.value)} />
                    </div>
                </div>
            </div>
        </div>
    );
}