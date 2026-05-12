'use client';

export function CaseCommandCenterFilters({
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    needsActionFilter,
    setNeedsActionFilter,
    hasOpenRequirementsFilter,
    setHasOpenRequirementsFilter
}: any) {
    return (
        <div className="flex flex-col sm:flex-row gap-4 items-center mb-6">
            <div className="flex-1 w-full">
                <input 
                    type="text"
                    placeholder="Search client or case..." 
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full flex h-10 rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent"
                />
            </div>
            <div className="w-full sm:w-48">
                <select 
                    value={statusFilter} 
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="flex h-10 w-full items-center justify-between rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent"
                >
                    <option value="ALL">All Statuses</option>
                    <option value="PENDING_REQUIREMENT">Pending Requirement</option>
                    <option value="IN_UNDERWRITING">In Underwriting</option>
                    <option value="APPROVED">Approved</option>
                    <option value="ISSUED">Issued</option>
                    <option value="PLACED">Placed</option>
                    <option value="DECLINED">Declined</option>
                </select>
            </div>
            <div className="w-full sm:w-48">
                <select 
                    value={needsActionFilter} 
                    onChange={(e) => setNeedsActionFilter(e.target.value)}
                    className="flex h-10 w-full items-center justify-between rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent"
                >
                    <option value="ALL">Any Action State</option>
                    <option value="NEEDS_AGENT_ACTION">Needs Agent Action</option>
                    <option value="NEEDS_OPS_ACTION">Needs Ops Action</option>
                </select>
            </div>
            <div className="w-full sm:w-48">
                <select 
                    value={hasOpenRequirementsFilter} 
                    onChange={(e) => setHasOpenRequirementsFilter(e.target.value)}
                    className="flex h-10 w-full items-center justify-between rounded-md border border-slate-300 bg-transparent px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent"
                >
                    <option value="ALL">All Requirements</option>
                    <option value="TRUE">Has Open Requirements</option>
                    <option value="FALSE">No Open Requirements</option>
                </select>
            </div>
        </div>
    );
}
