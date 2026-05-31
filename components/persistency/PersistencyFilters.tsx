'use client';
import { useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

export function PersistencyFilters() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    
    const [filters, setFilters] = useState<any>({});

    useEffect(() => {
        const current: any = {};
        searchParams.forEach((value, key) => { current[key] = value; });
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
        <div className="bg-slate-900 p-4 rounded-xl shadow-xl border border-slate-800 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Issue Date From</label>
                    <input type="date" className="w-full rounded-md border-slate-700 border p-2 text-sm" value={filters.issue_date_from || ''} onChange={e => handleChange('issue_date_from', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Issue Date To</label>
                    <input type="date" className="w-full rounded-md border-slate-700 border p-2 text-sm" value={filters.issue_date_to || ''} onChange={e => handleChange('issue_date_to', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Carrier ID</label>
                    <input type="text" placeholder="Carrier UUID" className="w-full rounded-md border-slate-700 border p-2 text-sm" value={filters.carrier_id || ''} onChange={e => handleChange('carrier_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Org ID</label>
                    <input type="text" placeholder="Organization UUID" className="w-full rounded-md border-slate-700 border p-2 text-sm" value={filters.organization_id || ''} onChange={e => handleChange('organization_id', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Agent ID</label>
                    <input type="text" placeholder="Agent UUID" className="w-full rounded-md border-slate-700 border p-2 text-sm" value={filters.agent_id || ''} onChange={e => handleChange('agent_id', e.target.value)} />
                </div>
            </div>
        </div>
    );
}
