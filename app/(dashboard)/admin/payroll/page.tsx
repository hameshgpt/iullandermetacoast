'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
    DollarSign, Clock, ShieldAlert, Users, AlertTriangle,
    ChevronRight, ChevronDown, Loader2, RefreshCw, FileText, CheckCircle2,
    LayoutList, Receipt, Eye, X, Download, ArrowRight
} from 'lucide-react';

// =============================================================================
// Types
// =============================================================================

interface PayrollDashboard {
    eligible: {
        all: { count: number; amount: number };
        active: { count: number; amount: number };
        by_agent: AgentEligible[];
    };
    held: {
        count: number;
        amount: number;
        agents: HeldAgent[];
    };
    excluded: {
        count: number;
        amount: number;
        items: ExcludedItem[];
    };
    paid: {
        lifetime: number;
        ytd: number;
        mtd: number;
        wtd: number;
        disbursement_count: number;
    };
    paid_by_agent: PaidAgent[];
    draft_batch: {
        count: number;
        amount: number;
        batch_id: string | null;
        batch_title: string | null;
        pay_period: string | null;
        agents: DraftBatchAgent[];
    };
    batches: {
        draft: number;
        approved: number;
        paid: number;
        partially_paid: number;
        total: number;
    };
}

interface AgentEligible { agent_id: string; agent_name: string; agent_email: string; agent_status: string; is_active: boolean; count: number; amount: number; }
interface HeldAgent { agent_id: string; agent_name: string; agent_email: string; hold_reason: string; count: number; amount: number; }
interface ExcludedItem { commission_id: string; agent_name: string; amount: number; exclusion_reason: string; }
interface PaidAgent { agent_id: string; agent_name: string; agent_email: string; lifetime: number; ytd: number; mtd: number; wtd: number; last_payment_date: string | null; last_bank_reference: string | null; }
interface DraftBatchAgent { agent_id: string; agent_name: string; agent_email: string; count: number; amount: number; }

interface MergedAgent {
    agent_id: string;
    agent_name: string;
    agent_email: string;
    ready_amount: number;
    ready_count: number;
    draft_amount: number;
    draft_count: number;
    paid_wtd: number;
    paid_mtd: number;
    paid_ytd: number;
    paid_lifetime: number;
    held_amount: number;
    held_count: number;
    hold_reason: string;
    last_paid: string | null;
    is_active: boolean;
    agent_status: string;
}

const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const fmtCompact = (n: number) => n === 0 ? '$0' : fmt(n);

const FINANCE_LINKS = [
    { label: 'Pay Periods', href: '/admin/finance/pay-periods', description: 'Create and manage pay periods', icon: LayoutList },
    { label: 'Payout Batches', href: '/admin/finance/payout-batches', description: 'Batch payroll for approval', icon: FileText },
    { label: 'Disbursements', href: '/admin/finance/disbursements', description: 'Record external bank payments', icon: Receipt },
    { label: 'Reconciliation', href: '/admin/finance/reconciliation', description: 'Cash reconciliation', icon: CheckCircle2 },
    { label: 'Producer Statements', href: '/admin/finance/statements/producers', description: 'Agent commission statements', icon: Users },
    { label: 'Commission Status', href: '/admin/finance/commission-status', description: 'Commission status management', icon: ShieldAlert },
];

const WORKFLOW_STEPS = [
    'Create Pay Period', 'Generate Statements', 'Lock Period', 'Create Batch',
    'Approve Batch', 'Export Wire Report', 'Pay from Bank', 'Record Payment'
];

// =============================================================================
// Main Component
// =============================================================================

export default function PayrollPage() {
    const [data, setData] = useState<PayrollDashboard | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [financeOpen, setFinanceOpen] = useState(false);
    const [workflowOpen, setWorkflowOpen] = useState(false);
    const [drawerAgentId, setDrawerAgentId] = useState<string | null>(null);
    const [drawerData, setDrawerData] = useState<any>(null);
    const [drawerLoading, setDrawerLoading] = useState(false);
    const [drawerTab, setDrawerTab] = useState<'due' | 'paid' | 'held' | 'all'>('all');

    const fetchData = async () => {
        setLoading(true); setError(null);
        try {
            const res = await fetch('/api/admin/payroll/summary');
            const json = await res.json();
            if (!json.ok) throw new Error(json.error || 'Failed to load payroll data');
            setData(json.data);
        } catch (e: any) { setError(e.message); } finally { setLoading(false); }
    };

    useEffect(() => { fetchData(); }, []);

    // Merge all agent data into unified leaderboard
    const mergedAgents = useMemo(() => {
        if (!data) return [];
        const map = new Map<string, MergedAgent>();

        const ensure = (id: string, name: string, email: string) => {
            if (!map.has(id)) {
                map.set(id, {
                    agent_id: id, agent_name: name, agent_email: email,
                    ready_amount: 0, ready_count: 0, draft_amount: 0, draft_count: 0,
                    paid_wtd: 0, paid_mtd: 0, paid_ytd: 0, paid_lifetime: 0,
                    held_amount: 0, held_count: 0, hold_reason: '',
                    last_paid: null, is_active: true, agent_status: 'ACTIVE',
                });
            }
            return map.get(id)!;
        };

        // Eligible unpaid
        for (const a of data.eligible.by_agent) {
            const m = ensure(a.agent_id, a.agent_name, a.agent_email);
            m.ready_amount = a.amount;
            m.ready_count = a.count;
            m.is_active = a.is_active;
            m.agent_status = a.agent_status;
        }

        // Draft batch
        for (const a of data.draft_batch.agents) {
            const m = ensure(a.agent_id, a.agent_name, a.agent_email);
            m.draft_amount = a.amount;
            m.draft_count = a.count;
        }

        // Paid
        for (const a of data.paid_by_agent) {
            const m = ensure(a.agent_id, a.agent_name, a.agent_email);
            m.paid_wtd = a.wtd;
            m.paid_mtd = a.mtd;
            m.paid_ytd = a.ytd;
            m.paid_lifetime = a.lifetime;
            m.last_paid = a.last_payment_date;
        }

        // Held
        for (const a of data.held.agents) {
            const m = ensure(a.agent_id, a.agent_name, a.agent_email);
            m.held_amount = a.amount;
            m.held_count = a.count;
            m.hold_reason = a.hold_reason;
        }

        // Sort: ready to pay first, then by total activity
        return Array.from(map.values()).sort((a, b) => {
            if (a.ready_amount !== b.ready_amount) return b.ready_amount - a.ready_amount;
            if (a.draft_amount !== b.draft_amount) return b.draft_amount - a.draft_amount;
            return b.paid_lifetime - a.paid_lifetime;
        });
    }, [data]);

    // Drawer
    const openAgentDrawer = async (agentId: string) => {
        setDrawerAgentId(agentId);
        setDrawerLoading(true);
        setDrawerData(null);
        setDrawerTab('all');
        try {
            const res = await fetch(`/api/admin/payroll/agents/${agentId}`);
            const json = await res.json();
            if (json.ok) setDrawerData(json.data);
        } catch {} finally { setDrawerLoading(false); }
    };

    const closeDrawer = () => { setDrawerAgentId(null); setDrawerData(null); };

    const exportAgentCSV = () => {
        if (!drawerData) return;
        const rows = drawerData.commissions.map((c: any) => ([
            drawerData.agent.name, drawerData.agent.email, c.client_name, c.carrier_name,
            c.policy_number, c.annual_premium, c.agent_commission, c.amount_paid || c.paid_to_agent,
            c.net_payable, c.payout_status || '', c.batch_id || '',
            c.pay_period_start ? `${c.pay_period_start} to ${c.pay_period_end}` : '',
            c.bank_reference || '', c.review_reason || ''
        ].map(v => `"${v}"`).join(',')));
        const header = 'Agent,Email,Client,Carrier,Policy,AP,Commission,Paid,Net Payable,Payout Status,Batch ID,Pay Period,Bank Ref,Notes';
        const blob = new Blob([header + '\n' + rows.join('\n')], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `payroll-detail-${drawerData.agent.name.replace(/\s+/g, '-')}.csv`; a.click();
        URL.revokeObjectURL(url);
    };

    // Filter drawer commissions by tab
    const filteredCommissions = useMemo(() => {
        if (!drawerData) return [];
        const all = drawerData.commissions;
        if (drawerTab === 'all') return all;
        if (drawerTab === 'due') return all.filter((c: any) =>
            c.commission_status === 'PAID' && c.comp_status === 'CALCULATED' &&
            c.payout_status !== 'PAID' && c.payout_status !== 'HELD' &&
            c.commission_status !== 'CHARGEBACK'
        );
        if (drawerTab === 'paid') return all.filter((c: any) => c.payout_status === 'PAID' || c.amount_paid > 0);
        if (drawerTab === 'held') return all.filter((c: any) =>
            c.payout_status === 'HELD' || c.comp_status === 'NEEDS_REVIEW' || c.commission_status === 'CHARGEBACK'
        );
        return all;
    }, [drawerData, drawerTab]);

    if (loading) {
        return (
            <div className="p-8 max-w-7xl mx-auto flex items-center justify-center min-h-[60vh]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
                    <p className="text-sm text-slate-400">Loading payroll dashboard...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8 max-w-7xl mx-auto">
                <div className="bg-rose-950/40 border border-rose-800 rounded-xl p-6 text-center">
                    <AlertTriangle className="h-8 w-8 text-rose-400 mx-auto mb-3" />
                    <p className="text-rose-300 font-medium">{error}</p>
                    <button onClick={fetchData} className="mt-4 text-sm text-rose-400 hover:text-rose-300 underline">Try again</button>
                </div>
            </div>
        );
    }

    if (!data) return null;

    const lastPayroll = data.paid_by_agent.reduce((latest, a) => {
        if (!a.last_payment_date) return latest;
        return !latest || new Date(a.last_payment_date) > new Date(latest) ? a.last_payment_date : latest;
    }, null as string | null);

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-100">Agent Payroll</h1>
                    <p className="text-sm text-slate-500 mt-0.5">Pay agents, track commissions, manage holds</p>
                </div>
                <button onClick={fetchData} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-medium text-slate-400 hover:text-brand-accent hover:border-brand-accent transition-colors">
                    <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </button>
            </div>

            {/* ================================================================= */}
            {/* TOP SUMMARY STRIP                                                  */}
            {/* ================================================================= */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <SummaryCard
                    label="Ready to Pay"
                    value={fmtCompact(data.eligible.active.amount)}
                    sub={`${data.eligible.active.count} commissions`}
                    color={data.eligible.active.amount > 0 ? 'emerald' : 'slate'}
                />
                <SummaryCard
                    label="In Draft Batch"
                    value={fmtCompact(data.draft_batch.amount)}
                    sub={`${data.draft_batch.count} items`}
                    color={data.draft_batch.amount > 0 ? 'indigo' : 'slate'}
                />
                <SummaryCard
                    label="Paid YTD"
                    value={fmtCompact(data.paid.ytd)}
                    sub={`${data.paid.disbursement_count} disbursements`}
                    color="slate"
                />
                <SummaryCard
                    label="Held / Review"
                    value={fmtCompact(data.held.amount + data.excluded.amount)}
                    sub={`${data.held.count + data.excluded.count} items`}
                    color={data.held.amount > 0 ? 'amber' : 'slate'}
                />
                <SummaryCard
                    label="Total Agents"
                    value={String(mergedAgents.length)}
                    sub={`${mergedAgents.filter(a => a.ready_amount > 0).length} with unpaid`}
                    color="slate"
                />
                <SummaryCard
                    label="Last Payroll"
                    value={lastPayroll ? new Date(lastPayroll).toLocaleDateString() : '—'}
                    sub={`Lifetime: ${fmtCompact(data.paid.lifetime)}`}
                    color="slate"
                />
            </div>

            {/* ================================================================= */}
            {/* AGENT PAYROLL BOARD                                                */}
            {/* ================================================================= */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                <div className="p-4 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                    <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                        <Users className="h-4 w-4 text-brand-accent" />
                        Agent Payroll Board
                    </h2>
                    <span className="text-xs text-slate-500">{mergedAgents.length} agents</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-800">
                        <thead className="bg-slate-950/60">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Agent</th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Ready to Pay</th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">In Draft</th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Paid WTD</th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Paid MTD</th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Paid YTD</th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Held</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Last Paid</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-400 uppercase tracking-wider">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {mergedAgents.map(agent => (
                                <tr key={agent.agent_id} className="hover:bg-slate-800/40 transition-colors group cursor-pointer" onClick={() => openAgentDrawer(agent.agent_id)}>
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-slate-200 group-hover:text-brand-accent transition-colors flex items-center gap-1.5">
                                            {agent.agent_name}
                                            {!agent.is_active && <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-900/40 text-rose-400 border border-rose-800/50 font-medium">Inactive</span>}
                                        </div>
                                        <div className="text-xs text-slate-500">{agent.agent_email}</div>
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono text-sm">
                                        {agent.ready_amount > 0 ? (
                                            <span className="font-semibold text-emerald-400">{fmt(agent.ready_amount)}</span>
                                        ) : (
                                            <span className="text-slate-600">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono text-sm">
                                        {agent.draft_amount > 0 ? (
                                            <span className="font-semibold text-indigo-400">{fmt(agent.draft_amount)}</span>
                                        ) : (
                                            <span className="text-slate-600">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono text-sm text-slate-300">{agent.paid_wtd > 0 ? fmt(agent.paid_wtd) : <span className="text-slate-600">—</span>}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm text-slate-300">{agent.paid_mtd > 0 ? fmt(agent.paid_mtd) : <span className="text-slate-600">—</span>}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm text-slate-300">{agent.paid_ytd > 0 ? fmt(agent.paid_ytd) : <span className="text-slate-600">—</span>}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm">
                                        {agent.held_amount > 0 ? (
                                            <span className="font-semibold text-amber-300">{fmt(agent.held_amount)}</span>
                                        ) : (
                                            <span className="text-slate-600">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-sm text-slate-500">
                                        {agent.last_paid ? new Date(agent.last_paid).toLocaleDateString() : '—'}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-brand-accent transition-colors">
                                            <Eye className="h-3.5 w-3.5" /> View
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        {mergedAgents.length > 0 && (
                            <tfoot className="bg-slate-950/60 border-t border-slate-700">
                                <tr>
                                    <td className="px-4 py-3 font-semibold text-slate-300 text-sm">Totals</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-emerald-400">{fmtCompact(mergedAgents.reduce((s, a) => s + a.ready_amount, 0))}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-indigo-400">{fmtCompact(mergedAgents.reduce((s, a) => s + a.draft_amount, 0))}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-300">{fmtCompact(mergedAgents.reduce((s, a) => s + a.paid_wtd, 0))}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-300">{fmtCompact(mergedAgents.reduce((s, a) => s + a.paid_mtd, 0))}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-slate-300">{fmtCompact(mergedAgents.reduce((s, a) => s + a.paid_ytd, 0))}</td>
                                    <td className="px-4 py-3 text-right font-mono text-sm font-bold text-amber-300">{fmtCompact(mergedAgents.reduce((s, a) => s + a.held_amount, 0))}</td>
                                    <td className="px-4 py-3" />
                                    <td className="px-4 py-3" />
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
                {mergedAgents.length === 0 && (
                    <div className="text-center py-12">
                        <Users className="h-10 w-10 text-slate-600 mx-auto mb-3" />
                        <p className="text-slate-400 font-medium">No agents with payroll activity</p>
                        <p className="text-xs text-slate-500 mt-1">Commission records will appear here as policies close.</p>
                    </div>
                )}
            </div>

            {/* ================================================================= */}
            {/* HELD / REVIEW (compact — only if items exist)                      */}
            {/* ================================================================= */}
            {(data.held.agents.length > 0 || data.excluded.items.length > 0) && (
                <div className="bg-slate-900 border border-amber-800/40 rounded-2xl shadow-xl overflow-hidden">
                    <div className="p-4 border-b border-amber-800/40 bg-amber-950/20 flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-amber-400" />
                        <h2 className="text-sm font-semibold text-amber-300">Held / Review</h2>
                        <span className="ml-auto text-xs text-amber-400 font-mono font-medium">{fmt(data.held.amount + data.excluded.amount)}</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-800 text-sm">
                            <thead className="bg-slate-950/40">
                                <tr>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-slate-400 uppercase">Agent</th>
                                    <th className="px-4 py-2 text-right text-xs font-medium text-slate-400 uppercase">Amount</th>
                                    <th className="px-4 py-2 text-right text-xs font-medium text-slate-400 uppercase">Count</th>
                                    <th className="px-4 py-2 text-left text-xs font-medium text-slate-400 uppercase">Reason</th>
                                    <th className="px-4 py-2 text-center text-xs font-medium text-slate-400 uppercase">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/50">
                                {data.held.agents.map(agent => (
                                    <tr key={agent.agent_id} className="hover:bg-slate-800/30 transition-colors cursor-pointer" onClick={() => openAgentDrawer(agent.agent_id)}>
                                        <td className="px-4 py-2">
                                            <span className="font-medium text-slate-200">{agent.agent_name}</span>
                                            <span className="ml-2 text-xs text-slate-500">{agent.agent_email}</span>
                                        </td>
                                        <td className="px-4 py-2 text-right font-mono font-semibold text-amber-300">{fmt(agent.amount)}</td>
                                        <td className="px-4 py-2 text-right text-slate-400">{agent.count}</td>
                                        <td className="px-4 py-2">
                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-900/40 text-amber-300 border border-amber-700/50">{agent.hold_reason}</span>
                                        </td>
                                        <td className="px-4 py-2 text-center">
                                            <span className="text-xs text-slate-500 hover:text-brand-accent transition-colors flex items-center justify-center gap-1">
                                                <Eye className="h-3 w-3" /> View
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                                {data.excluded.items.map(item => (
                                    <tr key={item.commission_id} className="hover:bg-slate-800/30 transition-colors">
                                        <td className="px-4 py-2">
                                            <span className="text-slate-300">{item.agent_name}</span>
                                        </td>
                                        <td className="px-4 py-2 text-right font-mono text-slate-400">{fmt(item.amount)}</td>
                                        <td className="px-4 py-2 text-right text-slate-500">1</td>
                                        <td className="px-4 py-2">
                                            <span className="font-mono text-xs text-slate-500 bg-slate-800 px-2 py-0.5 rounded">{item.exclusion_reason}</span>
                                        </td>
                                        <td className="px-4 py-2" />
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* DRAFT BATCH NOTICE (compact — only if batch exists)               */}
            {/* ================================================================= */}
            {data.draft_batch.batch_id && (
                <div className="bg-slate-900 border border-indigo-800/40 rounded-2xl shadow-xl p-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-indigo-400" />
                            <div>
                                <p className="text-sm font-semibold text-indigo-300">Draft Batch Active</p>
                                <p className="text-xs text-slate-500">{data.draft_batch.batch_title} • {data.draft_batch.pay_period}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-sm font-bold text-indigo-400 font-mono">{fmt(data.draft_batch.amount)}</span>
                            <span className="text-xs text-slate-500">{data.draft_batch.agents.length} agents • {data.draft_batch.count} items</span>
                            <Link href={`/admin/finance/payout-batches/${data.draft_batch.batch_id}`} className="flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors">
                                View Batch <ArrowRight className="h-3 w-3" />
                            </Link>
                            {data.draft_batch.batch_id && (
                                <>
                                    <Link
                                        href={`/api/admin/payroll/export?batch_id=${data.draft_batch.batch_id}&format=csv&type=summary`}
                                        className="flex items-center gap-1 px-2 py-1 bg-emerald-900/40 border border-emerald-700/40 rounded text-[10px] font-semibold text-emerald-400 hover:bg-emerald-900/60 transition-colors"
                                    >
                                        <Download className="h-3 w-3" /> Wire Summary
                                    </Link>
                                    <Link
                                        href={`/api/admin/payroll/export?batch_id=${data.draft_batch.batch_id}&format=csv&type=detail`}
                                        className="flex items-center gap-1 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-[10px] font-semibold text-slate-400 hover:text-slate-300 transition-colors"
                                    >
                                        <Download className="h-3 w-3" /> Detail
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* ADVANCED FINANCE TOOLS (collapsed)                                 */}
            {/* ================================================================= */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                <button onClick={() => setFinanceOpen(!financeOpen)} className="w-full p-4 flex items-center justify-between hover:bg-slate-800/30 transition-colors">
                    <span className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                        <LayoutList className="h-4 w-4 text-slate-500" />
                        Advanced Finance Tools
                    </span>
                    <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${financeOpen ? 'rotate-180' : ''}`} />
                </button>
                {financeOpen && (
                    <div className="p-4 pt-0 border-t border-slate-800">
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mt-4">
                            {FINANCE_LINKS.map(link => (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    className="bg-slate-800 border border-slate-700 rounded-xl p-3 hover:border-brand-accent hover:shadow-sm transition-all group"
                                >
                                    <link.icon className="h-4 w-4 text-slate-500 group-hover:text-brand-accent transition-colors mb-2" />
                                    <p className="text-xs font-semibold text-slate-200 group-hover:text-brand-accent transition-colors">{link.label}</p>
                                    <p className="text-[10px] text-slate-500 mt-0.5">{link.description}</p>
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* ================================================================= */}
            {/* PAYROLL PROCESS GUIDE (collapsed)                                  */}
            {/* ================================================================= */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                <button onClick={() => setWorkflowOpen(!workflowOpen)} className="w-full p-4 flex items-center justify-between hover:bg-slate-800/30 transition-colors">
                    <span className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-slate-500" />
                        Payroll Process Guide
                    </span>
                    <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${workflowOpen ? 'rotate-180' : ''}`} />
                </button>
                {workflowOpen && (
                    <div className="p-4 pt-0 border-t border-slate-800">
                        <div className="flex items-center gap-2 flex-wrap mt-4">
                            {WORKFLOW_STEPS.map((step, i) => (
                                <React.Fragment key={i}>
                                    {i > 0 && <ChevronRight className="h-3 w-3 text-slate-600 flex-shrink-0" />}
                                    <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5">
                                        <span className="w-4 h-4 rounded-full bg-brand-accent text-white text-[10px] flex items-center justify-center font-bold">{i + 1}</span>
                                        <span className="text-[11px] font-medium text-slate-300">{step}</span>
                                    </div>
                                </React.Fragment>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* ================================================================= */}
            {/* AGENT DETAIL DRAWER                                                */}
            {/* ================================================================= */}
            {drawerAgentId && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeDrawer} />
                    <div className="relative w-full max-w-4xl bg-slate-950 border-l border-slate-800 shadow-2xl overflow-y-auto">
                        {/* Drawer Header */}
                        <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur-sm border-b border-slate-800 px-6 py-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                                        <Users className="h-5 w-5 text-brand-accent" />
                                        {drawerData?.agent?.name || 'Loading...'}
                                    </h2>
                                    {drawerData?.agent && (
                                        <p className="text-xs text-slate-500 mt-0.5">{drawerData.agent.email} • {drawerData.agent.status}{!drawerData.agent.is_active && ' (Inactive)'}</p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    {drawerData && (
                                        <button onClick={exportAgentCSV} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs font-medium text-slate-300 hover:text-brand-accent hover:border-brand-accent transition-colors">
                                            <Download className="h-3.5 w-3.5" /> Export CSV
                                        </button>
                                    )}
                                    <button onClick={closeDrawer} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors">
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Summary strip */}
                            {drawerData && (
                                <div className="grid grid-cols-4 gap-2 mt-3">
                                    <MiniCard label="Due" value={fmtCompact(drawerData.summary.eligible_unpaid)} color={drawerData.summary.eligible_unpaid > 0 ? 'text-emerald-400' : 'text-slate-400'} />
                                    <MiniCard label="Paid YTD" value={fmtCompact(drawerData.summary.ytd_paid)} color="text-slate-200" />
                                    <MiniCard label="Held" value={fmtCompact(drawerData.summary.total_held)} color={drawerData.summary.total_held > 0 ? 'text-amber-300' : 'text-slate-400'} />
                                    <MiniCard label="Lifetime" value={fmtCompact(drawerData.summary.lifetime_paid)} color="text-slate-300" />
                                </div>
                            )}

                            {/* Tabs */}
                            {drawerData && (
                                <div className="flex items-center gap-1 mt-3 bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                                    {([
                                        { key: 'all', label: 'All' },
                                        { key: 'due', label: 'Due' },
                                        { key: 'paid', label: 'Paid' },
                                        { key: 'held', label: 'Held / Review' },
                                    ] as const).map(t => (
                                        <button
                                            key={t.key}
                                            onClick={() => setDrawerTab(t.key)}
                                            className={`flex-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                                                drawerTab === t.key
                                                    ? 'bg-slate-800 text-brand-accent shadow-sm'
                                                    : 'text-slate-400 hover:text-slate-200'
                                            }`}
                                        >
                                            {t.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {drawerLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
                            </div>
                        ) : drawerData ? (
                            <div className="p-4">
                                {filteredCommissions.length === 0 ? (
                                    <div className="text-center py-12">
                                        <p className="text-slate-500 text-sm">No commissions match this filter.</p>
                                    </div>
                                ) : (
                                    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                                        <div className="p-3 border-b border-slate-800 bg-slate-950/60">
                                            <span className="text-xs font-semibold text-slate-300">{filteredCommissions.length} commissions</span>
                                        </div>
                                        <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
                                            <table className="min-w-full divide-y divide-slate-800 text-xs">
                                                <thead className="bg-slate-950/60 sticky top-0">
                                                    <tr>
                                                        <th className="px-3 py-2 text-left font-medium text-slate-400 uppercase">Client</th>
                                                        <th className="px-3 py-2 text-left font-medium text-slate-400 uppercase">Carrier</th>
                                                        <th className="px-3 py-2 text-left font-medium text-slate-400 uppercase">Policy</th>
                                                        <th className="px-3 py-2 text-right font-medium text-slate-400 uppercase">AP</th>
                                                        <th className="px-3 py-2 text-right font-medium text-slate-400 uppercase">Commission</th>
                                                        <th className="px-3 py-2 text-right font-medium text-slate-400 uppercase">Paid</th>
                                                        <th className="px-3 py-2 text-left font-medium text-slate-400 uppercase">Status</th>
                                                        <th className="px-3 py-2 text-left font-medium text-slate-400 uppercase">Batch / Ref</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-800/50">
                                                    {filteredCommissions.map((c: any) => {
                                                        const payoutLabel = c.payout_status === 'PAID' ? 'Paid' :
                                                            c.payout_status === 'HELD' ? 'Held' :
                                                            c.batch_id ? 'In Batch' :
                                                            c.comp_status === 'NEEDS_REVIEW' ? 'Review' :
                                                            c.commission_status === 'CHARGEBACK' ? 'Chargeback' :
                                                            c.commission_status === 'PAID' && c.comp_status === 'CALCULATED' ? 'Ready' : c.payout_status || '—';
                                                        const statusColor = c.payout_status === 'PAID' ? 'text-emerald-400' :
                                                            c.payout_status === 'HELD' ? 'text-amber-300' :
                                                            c.commission_status === 'CHARGEBACK' ? 'text-rose-400' :
                                                            payoutLabel === 'Ready' ? 'text-emerald-400/70' : 'text-slate-400';
                                                        return (
                                                            <tr key={c.id} className="hover:bg-slate-800/30 transition-colors">
                                                                <td className="px-3 py-2 text-slate-200 whitespace-nowrap max-w-[140px] truncate">{c.client_name}</td>
                                                                <td className="px-3 py-2 text-slate-300 whitespace-nowrap max-w-[120px] truncate">{c.carrier_name}</td>
                                                                <td className="px-3 py-2 font-mono text-slate-400">{c.policy_number}</td>
                                                                <td className="px-3 py-2 text-right font-mono text-slate-400">{fmt(c.annual_premium)}</td>
                                                                <td className="px-3 py-2 text-right font-mono font-semibold text-slate-200">{fmt(c.agent_commission)}</td>
                                                                <td className="px-3 py-2 text-right font-mono">
                                                                    {c.amount_paid > 0 ? (
                                                                        <span className="text-emerald-400 font-semibold">{fmt(c.amount_paid)}</span>
                                                                    ) : c.paid_to_agent > 0 ? (
                                                                        <span className="text-emerald-400/60">{fmt(c.paid_to_agent)}</span>
                                                                    ) : (
                                                                        <span className="text-slate-600">—</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                    <span className={`font-semibold ${statusColor}`}>{payoutLabel}</span>
                                                                    {c.review_reason && <span className="block text-[10px] text-amber-300/60 mt-0.5 truncate max-w-[100px]" title={c.review_reason}>{c.review_reason}</span>}
                                                                </td>
                                                                <td className="px-3 py-2 text-slate-500 font-mono text-[11px]">
                                                                    {c.bank_reference || (c.batch_id ? c.batch_id.slice(0, 8) + '…' : '—')}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-center justify-center py-20">
                                <p className="text-slate-500">Failed to load agent data.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

// =============================================================================
// Sub-components
// =============================================================================

function SummaryCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: 'emerald' | 'indigo' | 'amber' | 'slate' }) {
    const borders: Record<string, string> = {
        emerald: 'border-emerald-800/50',
        indigo: 'border-indigo-800/50',
        amber: 'border-amber-800/50',
        slate: 'border-slate-800',
    };
    const values: Record<string, string> = {
        emerald: 'text-emerald-400',
        indigo: 'text-indigo-400',
        amber: 'text-amber-300',
        slate: 'text-slate-200',
    };
    return (
        <div className={`bg-slate-900 rounded-xl px-4 py-3 border ${borders[color]} shadow-lg`}>
            <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">{label}</p>
            <p className={`text-xl font-extrabold font-mono tracking-tight ${values[color]}`}>{value}</p>
            <p className="text-[10px] text-slate-600 mt-0.5">{sub}</p>
        </div>
    );
}

function MiniCard({ label, value, color }: { label: string; value: string; color: string }) {
    return (
        <div className="bg-slate-900 rounded-lg px-3 py-2 border border-slate-800">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</p>
            <p className={`text-sm font-bold font-mono ${color}`}>{value}</p>
        </div>
    );
}
