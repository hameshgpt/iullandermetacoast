'use client';
import { useState } from 'react';

export function AnalyticsFilters({ onFilterChange, hideOrgFilter }: { onFilterChange: (f: any) => void, hideOrgFilter?: boolean }) {
    const [agentId, setAgentId] = useState('');
    const [orgId, setOrgId] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [status, setStatus] = useState('');
    const [payoutStatus, setPayoutStatus] = useState('');
    
    // Checkboxes
    const [needsAgentAction, setNeedsAgentAction] = useState(false);
    const [needsOpsAction, setNeedsOpsAction] = useState(false);
    const [staleOnly, setStaleOnly] = useState(false);
    const [openReqsOnly, setOpenReqsOnly] = useState(false);

    const apply = () => {
        const filters: any = {};
        if (agentId) filters.agent_id = agentId;
        if (orgId && !hideOrgFilter) filters.organization_id = orgId;
        if (dateFrom) filters.date_from = dateFrom;
        if (dateTo) filters.date_to = dateTo;
        if (status) filters.carrier_status_normalized = status;
        if (payoutStatus) filters.payout_status = payoutStatus;
        if (needsAgentAction) filters.needs_agent_action = 'true';
        if (needsOpsAction) filters.needs_ops_action = 'true';
        if (staleOnly) filters.stale_only = 'true';
        if (openReqsOnly) filters.open_requirements_only = 'true';
        onFilterChange(filters);
    };

    return (
        <div className="bg-slate-900 rounded-xl border p-4 shadow-xl mb-6 flex flex-col gap-4">
            <div className="flex gap-4 items-end flex-wrap">
                {!hideOrgFilter && (
                    <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1">Organization ID</label>
                        <input type="text" value={orgId} onChange={e => setOrgId(e.target.value)} className="border rounded px-3 py-1.5 text-sm" placeholder="Filter by org..." />
                    </div>
                )}
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Agent ID</label>
                    <input type="text" value={agentId} onChange={e => setAgentId(e.target.value)} className="border rounded px-3 py-1.5 text-sm" placeholder="Filter by agent..." />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Date From</label>
                    <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Date To</label>
                    <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="border rounded px-3 py-1.5 text-sm" />
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Carrier Status</label>
                    <select value={status} onChange={e => setStatus(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
                        <option value="">Any</option>
                        <option value="SUBMITTED">Submitted</option>
                        <option value="IN_UNDERWRITING">In Underwriting</option>
                        <option value="APPROVED">Approved</option>
                        <option value="PLACED">Placed</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Payout Status</label>
                    <select value={payoutStatus} onChange={e => setPayoutStatus(e.target.value)} className="border rounded px-3 py-1.5 text-sm">
                        <option value="">Any</option>
                        <option value="APPROVED">Approved (Unpaid)</option>
                        <option value="PARTIALLY_PAID">Partially Paid</option>
                        <option value="VARIANCE">Variance</option>
                    </select>
                </div>
                <button onClick={apply} className="bg-slate-900 text-white px-4 py-1.5 rounded text-sm font-medium hover:bg-slate-800/40 transition">Apply Filters</button>
            </div>
            <div className="flex gap-4 items-center flex-wrap text-sm text-slate-300">
                <label className="flex items-center gap-2"><input type="checkbox" checked={needsAgentAction} onChange={e => setNeedsAgentAction(e.target.checked)} /> Needs Agent Action</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={needsOpsAction} onChange={e => setNeedsOpsAction(e.target.checked)} /> Needs Ops Action</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={staleOnly} onChange={e => setStaleOnly(e.target.checked)} /> Stale Only ({'>'}14d)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={openReqsOnly} onChange={e => setOpenReqsOnly(e.target.checked)} /> Open Reqs Only</label>
            </div>
        </div>
    );
}