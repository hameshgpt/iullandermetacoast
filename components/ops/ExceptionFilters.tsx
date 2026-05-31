'use client';
import { useState, useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';

export function ExceptionFilters({ isHistory = false }: { isHistory?: boolean }) {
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

    const handleApply = () => {
        const params = new URLSearchParams();
        for (const [k, v] of Object.entries(filters)) {
            if (v !== '' && v !== undefined) params.set(k, v as string);
        }
        router.push(`${pathname}?${params.toString()}`);
    };

    const handleChange = (k: string, v: string) => {
        setFilters((prev: any) => ({ ...prev, [k]: v }));
    };

    return (
        <div className="bg-slate-900 p-4 rounded-lg shadow-xl border border-slate-800 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-4">
                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Organization ID</label>
                    <input type="text" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.organization_id || ''} onChange={e => handleChange('organization_id', e.target.value)} />
                </div>
                {!isHistory && (
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Reason Code</label>
                        <input type="text" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.reason_code || ''} onChange={e => handleChange('reason_code', e.target.value)} />
                    </div>
                )}
                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Target Entity Type</label>
                    <input type="text" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.target_entity_type || ''} onChange={e => handleChange('target_entity_type', e.target.value)} />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Target Entity ID</label>
                    <input type="text" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.target_entity_id || ''} onChange={e => handleChange('target_entity_id', e.target.value)} />
                </div>
                {isHistory && (
                    <>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1">Status</label>
                            <input type="text" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.status || ''} onChange={e => handleChange('status', e.target.value)} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-300 mb-1">Repair Type</label>
                            <input type="text" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.repair_type || ''} onChange={e => handleChange('repair_type', e.target.value)} />
                        </div>
                    </>
                )}
                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Created After</label>
                    <input type="date" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.created_after || ''} onChange={e => handleChange('created_after', e.target.value)} />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Created Before</label>
                    <input type="date" className="w-full rounded-md border-slate-700 shadow-xl sm:text-sm p-2 border" value={filters.created_before || ''} onChange={e => handleChange('created_before', e.target.value)} />
                </div>
            </div>
            <div className="flex justify-end">
                <button onClick={handleApply} className="bg-slate-900 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-slate-800/40">
                    Apply Filters
                </button>
            </div>
        </div>
    );
}
