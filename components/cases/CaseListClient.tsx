'use client';

import { useState, useEffect } from 'react';
import { CaseCommandCenterFilters } from './CaseCommandCenterFilters';
import { CaseCommandCenterTable } from './CaseCommandCenterTable';
import { CaseSummaryCards } from './CaseSummaryCards';
import { Loader2 } from 'lucide-react';

export function CaseListClient({ apiPath, basePath }: { apiPath: string, basePath: string }) {
    const [metrics, setMetrics] = useState<any>(null);
    const [cases, setCases] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [hasMore, setHasMore] = useState(false);
    const [offset, setOffset] = useState(0);

    // Filters
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [needsActionFilter, setNeedsActionFilter] = useState('ALL');
    const [hasOpenRequirementsFilter, setHasOpenRequirementsFilter] = useState('ALL');

    // Debounced search
    const [debouncedSearch, setDebouncedSearch] = useState('');

    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search), 300);
        return () => clearTimeout(t);
    }, [search]);

    useEffect(() => {
        fetch(`${apiPath}/metrics`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) setMetrics(data.data);
            });
    }, [apiPath]);

    const fetchCases = async (reset = false) => {
        setLoading(true);
        const currentOffset = reset ? 0 : offset;
        
        let url = `${apiPath}?limit=50&offset=${currentOffset}`;
        if (debouncedSearch) url += `&search=${encodeURIComponent(debouncedSearch)}`;
        if (statusFilter !== 'ALL') url += `&carrier_status_normalized=${statusFilter}`;
        
        if (needsActionFilter === 'NEEDS_AGENT_ACTION') url += `&needs_agent_action=true`;
        if (needsActionFilter === 'NEEDS_OPS_ACTION') url += `&needs_ops_action=true`;
        
        if (hasOpenRequirementsFilter === 'TRUE') url += `&has_open_requirements=true`;
        if (hasOpenRequirementsFilter === 'FALSE') url += `&has_open_requirements=false`;

        try {
            const res = await fetch(url);
            const data = await res.json();
            if (data.ok) {
                if (reset) {
                    setCases(data.data.cases);
                } else {
                    setCases(prev => [...prev, ...data.data.cases]);
                }
                setHasMore(data.data.has_more);
                setOffset(currentOffset + 50);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCases(true);
    }, [debouncedSearch, statusFilter, needsActionFilter, hasOpenRequirementsFilter]);

    return (
        <div className="space-y-6">
            <CaseSummaryCards metrics={metrics} />
            
            <CaseCommandCenterFilters 
                search={search} setSearch={setSearch}
                statusFilter={statusFilter} setStatusFilter={setStatusFilter}
                needsActionFilter={needsActionFilter} setNeedsActionFilter={setNeedsActionFilter}
                hasOpenRequirementsFilter={hasOpenRequirementsFilter} setHasOpenRequirementsFilter={setHasOpenRequirementsFilter}
            />

            <CaseCommandCenterTable cases={cases} basePath={basePath} />

            {loading && (
                <div className="flex justify-center p-4">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
            )}

            {!loading && hasMore && (
                <div className="flex justify-center mt-4">
                    <button className="text-sm font-medium text-slate-100 bg-slate-900 border border-slate-800 hover:bg-slate-100 hover:text-slate-100 h-10 px-4 py-2 rounded-md" onClick={() => fetchCases(false)}>
                        Load More
                    </button>
                </div>
            )}
        </div>
    );
}
