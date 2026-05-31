'use client';
export function ChargebackFilters({ filters, setFilters }: { filters: any, setFilters: any }) {
    return (
        <div className="flex gap-4 mb-4">
            <select className="bg-slate-800 border border-slate-700 text-slate-200 p-2 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-accent focus:border-brand-accent transition-colors" value={filters.status || ''} onChange={e => setFilters({...filters, status: e.target.value})}>
                <option value="">All Statuses</option>
                <option value="OPEN">Open</option>
                <option value="PARTIALLY_RECOVERED">Partially Recovered</option>
                <option value="RECOVERED">Recovered</option>
                <option value="WRITTEN_OFF">Written Off</option>
            </select>
        </div>
    );
}