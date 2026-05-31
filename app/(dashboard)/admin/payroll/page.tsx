'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
    DollarSign, Clock, ShieldAlert, Ban, TrendingUp,
    Download, ExternalLink, Users, Wallet, AlertTriangle,
    ChevronRight, Loader2, RefreshCw, FileText, CheckCircle2,
    Info, ArrowRight, LayoutList, Receipt
} from 'lucide-react';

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

interface AgentEligible {
    agent_id: string;
    agent_name: string;
    agent_email: string;
    agent_status: string;
    is_active: boolean;
    count: number;
    amount: number;
}

interface HeldAgent {
    agent_id: string;
    agent_name: string;
    agent_email: string;
    hold_reason: string;
    count: number;
    amount: number;
}

interface ExcludedItem {
    commission_id: string;
    agent_name: string;
    amount: number;
    exclusion_reason: string;
}

interface PaidAgent {
    agent_id: string;
    agent_name: string;
    agent_email: string;
    lifetime: number;
    ytd: number;
    mtd: number;
    wtd: number;
    last_payment_date: string | null;
    last_bank_reference: string | null;
}

interface DraftBatchAgent {
    agent_id: string;
    agent_name: string;
    agent_email: string;
    count: number;
    amount: number;
}

const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

const WORKFLOW_STEPS = [
    { num: 1, label: 'Create Pay Period', href: '/admin/finance/pay-periods' },
    { num: 2, label: 'Generate Statements', href: '/admin/finance/pay-periods' },
    { num: 3, label: 'Lock Period', href: '/admin/finance/pay-periods' },
    { num: 4, label: 'Create Batch', href: '/admin/finance/payout-batches' },
    { num: 5, label: 'Approve Batch', href: '/admin/finance/payout-batches' },
    { num: 6, label: 'Export Wire Report', href: null },
    { num: 7, label: 'Pay from Bank', href: null },
    { num: 8, label: 'Record Payment', href: '/admin/finance/disbursements' },
];

const FINANCE_LINKS = [
    { label: 'Pay Periods', href: '/admin/finance/pay-periods', description: 'Create and manage pay periods', icon: LayoutList },
    { label: 'Payout Batches', href: '/admin/finance/payout-batches', description: 'Batch payroll for approval', icon: FileText },
    { label: 'Disbursements', href: '/admin/finance/disbursements', description: 'Record external bank payments', icon: Receipt },
    { label: 'Reconciliation', href: '/admin/finance/reconciliation', description: 'Cash reconciliation', icon: CheckCircle2 },
    { label: 'Producer Statements', href: '/admin/finance/statements/producers', description: 'Agent commission statements', icon: Users },
    { label: 'Commission Status', href: '/admin/finance/commission-status', description: 'Commission status management', icon: ShieldAlert },
];

export default function PayrollPage() {
    const [data, setData] = useState<PayrollDashboard | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/admin/payroll/summary');
            const json = await res.json();
            if (!json.ok) throw new Error(json.error || 'Failed to load payroll data');
            setData(json.data);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    if (loading) {
        return (
            <div className="p-8 max-w-7xl mx-auto flex items-center justify-center min-h-[60vh]">
                <div className="flex flex-col items-center gap-3">
                    <Loader2 className="h-8 w-8 animate-spin text-brand-accent" />
                    <p className="text-sm text-slate-500">Loading payroll dashboard...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-8 max-w-7xl mx-auto">
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
                    <AlertTriangle className="h-8 w-8 text-red-500 mx-auto mb-3" />
                    <p className="text-red-800 font-medium">{error}</p>
                    <button onClick={fetchData} className="mt-4 text-sm text-red-600 hover:text-red-800 underline">
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    if (!data) return null;

    const closedBatches = data.batches.total - data.batches.draft - data.batches.approved;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Payroll</h1>
                    <p className="text-slate-500 mt-1">Commission payroll management — review, approve, and track agent payments</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={fetchData}
                        className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 transition-colors"
                    >
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </button>
                </div>
            </div>

            {/* ================================================================= */}
            {/* TOP SUMMARY CARDS — always visible                                */}
            {/* ================================================================= */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <SummaryCard
                    title="Eligible Unpaid"
                    value={fmt(data.eligible.active.amount)}
                    subtitle={`${data.eligible.active.count} commissions`}
                    icon={<DollarSign className="h-5 w-5" />}
                    color="emerald"
                />
                <SummaryCard
                    title="In Draft Batch"
                    value={fmt(data.draft_batch.amount)}
                    subtitle={`${data.draft_batch.count} commissions`}
                    icon={<FileText className="h-5 w-5" />}
                    color="indigo"
                />
                <SummaryCard
                    title="Paid / Recorded"
                    value={fmt(data.paid.lifetime)}
                    subtitle={`${data.paid.disbursement_count} disbursements`}
                    icon={<Wallet className="h-5 w-5" />}
                    color="blue"
                />
                <SummaryCard
                    title="Held / Review"
                    value={fmt(data.held.amount)}
                    subtitle={`${data.held.count} commissions • ${data.held.agents.length} agents`}
                    icon={<Clock className="h-5 w-5" />}
                    color="amber"
                />
                <SummaryCard
                    title="Payout Batches"
                    value={String(data.batches.total)}
                    subtitle={closedBatches > 0 ? `${closedBatches} closed` : 'none yet'}
                    icon={<FileText className="h-5 w-5" />}
                    color="slate"
                />
                <SummaryCard
                    title="Disbursements"
                    value={String(data.paid.disbursement_count)}
                    subtitle={data.paid.disbursement_count > 0 ? 'fully allocated' : 'none yet'}
                    icon={<Receipt className="h-5 w-5" />}
                    color="slate"
                />
            </div>

            {/* ================================================================= */}
            {/* STATE-SPECIFIC WARNINGS                                           */}
            {/* ================================================================= */}
            {data.eligible.active.count === 0 && data.draft_batch.count === 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
                    <Info className="h-5 w-5 text-slate-400 mt-0.5 flex-shrink-0" />
                    <div>
                        <p className="text-sm font-medium text-slate-700">No pending payroll batch</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                            All currently recorded payable commissions have either been paid, held, or are not yet eligible. No commissions are currently ready for payment.
                        </p>
                    </div>
                </div>
            )}

            {data.paid.lifetime > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
                    <Info className="h-5 w-5 text-blue-400 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-blue-700">
                        Payments shown here were recorded from external bank activity. The CRM does not move money.
                    </p>
                </div>
            )}

            {/* ================================================================= */}
            {/* SECTION A: Ready to Pay                                           */}
            {/* ================================================================= */}
            <section>
                <SectionHeader
                    letter="A"
                    title="Ready to Pay"
                    subtitle={`${data.eligible.active.count} commissions • ${fmt(data.eligible.active.amount)}`}
                    color="emerald"
                />
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mt-3">
                    {data.eligible.by_agent.filter(a => a.is_active && a.agent_status === 'ACTIVE').length > 0 ? (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Agent</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Eligible Count</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Eligible Unpaid</th>
                                        {data.paid_by_agent.length > 0 && (
                                            <>
                                                <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">MTD Paid</th>
                                                <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">YTD Paid</th>
                                                <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Lifetime Paid</th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Last Payment</th>
                                                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Bank Ref</th>
                                            </>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-slate-100">
                                    {data.eligible.by_agent
                                        .filter(a => a.is_active && a.agent_status === 'ACTIVE')
                                        .map(agent => {
                                            const paidData = data.paid_by_agent.find(p => p.agent_id === agent.agent_id);
                                            return (
                                                <tr key={agent.agent_id} className="hover:bg-slate-50 transition-colors">
                                                    <td className="px-4 py-3">
                                                        <div className="font-medium text-slate-900">{agent.agent_name}</div>
                                                        <div className="text-xs text-slate-500">{agent.agent_email}</div>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Active
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right text-sm text-slate-700">{agent.count}</td>
                                                    <td className="px-4 py-3 text-right text-sm font-semibold text-emerald-700">{fmt(agent.amount)}</td>
                                                    {data.paid_by_agent.length > 0 && (
                                                        <>
                                                            <td className="px-4 py-3 text-right text-sm text-slate-600">{fmt(paidData?.mtd || 0)}</td>
                                                            <td className="px-4 py-3 text-right text-sm text-slate-600">{fmt(paidData?.ytd || 0)}</td>
                                                            <td className="px-4 py-3 text-right text-sm text-slate-600">{fmt(paidData?.lifetime || 0)}</td>
                                                            <td className="px-4 py-3 text-sm text-slate-500">
                                                                {paidData?.last_payment_date
                                                                    ? new Date(paidData.last_payment_date).toLocaleDateString()
                                                                    : '—'}
                                                            </td>
                                                            <td className="px-4 py-3 text-sm text-slate-500 font-mono text-xs">
                                                                {paidData?.last_bank_reference || '—'}
                                                            </td>
                                                        </>
                                                    )}
                                                </tr>
                                            );
                                        })}
                                </tbody>
                                <tfoot className="bg-slate-50">
                                    <tr>
                                        <td className="px-4 py-3 font-semibold text-slate-700">Total</td>
                                        <td className="px-4 py-3"></td>
                                        <td className="px-4 py-3 text-right font-semibold text-slate-700">{data.eligible.active.count}</td>
                                        <td className="px-4 py-3 text-right font-bold text-emerald-700">{fmt(data.eligible.active.amount)}</td>
                                        {data.paid_by_agent.length > 0 && (
                                            <>
                                                <td className="px-4 py-3 text-right font-semibold text-slate-600">{fmt(data.paid.mtd)}</td>
                                                <td className="px-4 py-3 text-right font-semibold text-slate-600">{fmt(data.paid.ytd)}</td>
                                                <td className="px-4 py-3 text-right font-semibold text-slate-600">{fmt(data.paid.lifetime)}</td>
                                                <td className="px-4 py-3" colSpan={2}></td>
                                            </>
                                        )}
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    ) : (
                        <div className="p-8 text-center">
                            <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto mb-2" />
                            <p className="text-sm font-medium text-slate-700">No commissions are currently ready for payment</p>
                            <p className="text-xs text-slate-500 mt-1">All eligible commissions have been processed or are held for review.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION B: In Draft Batch                                         */}
            {/* ================================================================= */}
            <section>
                <SectionHeader
                    letter="B"
                    title="In Draft Batch"
                    subtitle={data.draft_batch.count > 0
                        ? `${data.draft_batch.count} commissions • ${fmt(data.draft_batch.amount)}`
                        : 'No draft batch pending'}
                    color="indigo"
                />
                {data.draft_batch.count > 0 ? (
                    <div className="bg-white border border-indigo-200 rounded-xl overflow-hidden mt-3">
                        <div className="p-4 border-b bg-indigo-50 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-indigo-600" />
                                <h3 className="font-semibold text-indigo-800">Draft Payroll Batch — Pending Finance Review</h3>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className="text-sm text-indigo-600 font-medium">{fmt(data.draft_batch.amount)}</span>
                                {data.draft_batch.batch_id && (
                                    <>
                                        <Link
                                            href={`/api/admin/payroll/export?batch_id=${data.draft_batch.batch_id}&format=csv&type=summary`}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-emerald-400 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            Wire Summary (for bank)
                                        </Link>
                                        <Link
                                            href={`/api/admin/payroll/export?batch_id=${data.draft_batch.batch_id}&format=csv&type=detail`}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-600 hover:bg-slate-50 transition-colors"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            Payroll Detail (backup)
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                        <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200">
                            <p className="text-xs text-emerald-800">
                                <strong>Use Wire Summary Export for bank payments.</strong> Payroll Detail Export is for backup/audit only and must not be used to determine payment amounts.
                            </p>
                        </div>
                        {data.draft_batch.batch_title && (
                            <div className="px-4 py-2 bg-indigo-50/50 border-b border-indigo-100 text-xs text-indigo-600">
                                {data.draft_batch.batch_title} • {data.draft_batch.pay_period}
                            </div>
                        )}
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-indigo-100">
                                <thead className="bg-indigo-50/30">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-indigo-500 uppercase tracking-wider">Agent</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-indigo-500 uppercase tracking-wider">Commissions</th>
                                        <th className="px-4 py-3 text-right text-xs font-medium text-indigo-500 uppercase tracking-wider">Wire Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-indigo-50">
                                    {data.draft_batch.agents.map(agent => (
                                        <tr key={agent.agent_id} className="hover:bg-indigo-50/30 transition-colors">
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-slate-900">{agent.agent_name}</div>
                                                <div className="text-xs text-slate-500">{agent.agent_email}</div>
                                            </td>
                                            <td className="px-4 py-3 text-right text-sm text-slate-700">{agent.count}</td>
                                            <td className="px-4 py-3 text-right text-sm font-semibold text-indigo-700">{fmt(agent.amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot className="bg-indigo-50/50">
                                    <tr>
                                        <td className="px-4 py-3 font-semibold text-slate-700">Total</td>
                                        <td className="px-4 py-3 text-right font-semibold text-slate-700">{data.draft_batch.count}</td>
                                        <td className="px-4 py-3 text-right font-bold text-indigo-700">{fmt(data.draft_batch.amount)}</td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                        <div className="px-4 py-3 bg-amber-50 border-t border-amber-200">
                            <p className="text-xs text-amber-700">
                                <AlertTriangle className="h-3.5 w-3.5 inline mr-1" />
                                <strong>DO NOT PAY YET.</strong> This batch is in DRAFT status pending finance review.
                                Download the Wire Export CSV to review, then approve before sending bank payments.
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="bg-white border border-slate-200 rounded-xl p-6 mt-3 text-center">
                        <p className="text-sm text-slate-500">No draft batch currently pending. Create a new pay period to start a payroll cycle.</p>
                    </div>
                )}
            </section>

            {/* ================================================================= */}
            {/* SECTION C: Paid / Recorded                                        */}
            {/* ================================================================= */}
            {(data.paid.lifetime > 0 || data.paid_by_agent.length > 0) && (
                <section>
                    <SectionHeader
                        letter="C"
                        title="Paid / Recorded"
                        subtitle={`${fmt(data.paid.lifetime)} total • ${data.paid.disbursement_count} disbursements`}
                        color="blue"
                    />
                    <div className="space-y-3 mt-3">
                        {/* Period totals */}
                        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                            <div className="p-4 border-b bg-slate-50 flex items-center justify-between">
                                <h3 className="font-semibold text-slate-800">Payment Period Totals</h3>
                                <Link href="/admin/finance/disbursements" className="text-xs text-brand-accent hover:underline flex items-center gap-1">
                                    View Disbursements <ArrowRight className="h-3 w-3" />
                                </Link>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-slate-100">
                                <PeriodStat label="Week-to-Date" value={fmt(data.paid.wtd)} />
                                <PeriodStat label="Month-to-Date" value={fmt(data.paid.mtd)} />
                                <PeriodStat label="Year-to-Date" value={fmt(data.paid.ytd)} />
                                <PeriodStat label="Lifetime" value={fmt(data.paid.lifetime)} />
                            </div>
                        </div>

                        {/* Batch status */}
                        {data.batches.total > 0 && (
                            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                                <div className="p-4 border-b bg-slate-50 flex items-center justify-between">
                                    <h3 className="font-semibold text-slate-800">Payout Batch Status</h3>
                                    <Link href="/admin/finance/payout-batches" className="text-xs text-brand-accent hover:underline flex items-center gap-1">
                                        View All Batches <ArrowRight className="h-3 w-3" />
                                    </Link>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-slate-100">
                                    <PeriodStat label="Draft" value={String(data.batches.draft)} />
                                    <PeriodStat label="Approved" value={String(data.batches.approved)} />
                                    <PeriodStat label="Paid" value={String(data.batches.paid)} />
                                    <PeriodStat label="Closed" value={String(closedBatches)} />
                                    <PeriodStat label="Total" value={String(data.batches.total)} />
                                </div>
                                {closedBatches > 0 && (
                                    <div className="px-4 py-2 bg-slate-50 border-t text-xs text-slate-500">
                                        {closedBatches === data.batches.total
                                            ? `All ${closedBatches} batches are closed/historical. Total paid through disbursement trail: ${fmt(data.paid.lifetime)}`
                                            : `${closedBatches} of ${data.batches.total} batches are closed/historical.`}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* ================================================================= */}
            {/* SECTION D: Held / Excluded                                        */}
            {/* ================================================================= */}
            {(data.held.agents.length > 0 || data.excluded.items.length > 0) && (
                <section>
                    <SectionHeader
                        letter="D"
                        title="Held / Excluded"
                        subtitle={`${data.held.count + data.excluded.count} commissions • ${fmt(data.held.amount + data.excluded.amount)}`}
                        color="amber"
                    />
                    <div className="space-y-3 mt-3">
                        {/* Held Agents */}
                        {data.held.agents.length > 0 && (
                            <div className="bg-white border border-amber-200 rounded-xl overflow-hidden">
                                <div className="p-4 border-b bg-amber-50 flex items-center gap-2">
                                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                                    <h3 className="font-semibold text-amber-800">Held — Pending Finance Decision</h3>
                                    <span className="ml-auto text-sm text-amber-600 font-medium">{fmt(data.held.amount)}</span>
                                </div>
                                <div className="divide-y divide-amber-100">
                                    {data.held.agents.map(agent => (
                                        <div key={agent.agent_id} className="px-4 py-3 flex items-center justify-between">
                                            <div>
                                                <span className="font-medium text-slate-800">{agent.agent_name}</span>
                                                <span className="ml-2 text-xs text-slate-500">{agent.agent_email}</span>
                                                <span className="ml-3 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                                                    {agent.hold_reason}
                                                </span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-sm font-semibold text-amber-700">{fmt(agent.amount)}</span>
                                                <span className="text-xs text-slate-500 ml-2">({agent.count} commissions)</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Excluded */}
                        {data.excluded.items.length > 0 && (
                            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                                <div className="p-4 border-b bg-slate-50 flex items-center gap-2">
                                    <Ban className="h-4 w-4 text-slate-500" />
                                    <h3 className="font-semibold text-slate-700">Excluded from Payroll</h3>
                                    <span className="ml-auto text-sm text-slate-500">{fmt(data.excluded.amount)}</span>
                                </div>
                                <div className="divide-y divide-slate-100">
                                    {data.excluded.items.map(item => (
                                        <div key={item.commission_id} className="px-4 py-3 flex items-center justify-between">
                                            <div>
                                                <span className="text-sm text-slate-700">{item.agent_name}</span>
                                                <span className="ml-3 font-mono text-xs text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                                                    {item.exclusion_reason}
                                                </span>
                                            </div>
                                            <span className="text-sm text-slate-500">{fmt(item.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            )}

            {/* ================================================================= */}
            {/* SECTION E: Needs Review (if any non-ACTIVE agents have eligible)  */}
            {/* ================================================================= */}
            {data.eligible.by_agent.filter(a => !a.is_active || a.agent_status !== 'ACTIVE').length > 0 && (
                <section>
                    <SectionHeader
                        letter="E"
                        title="Needs Review"
                        subtitle={`${data.eligible.by_agent.filter(a => !a.is_active || a.agent_status !== 'ACTIVE').length} agents with eligible commissions but non-active status`}
                        color="rose"
                    />
                    <div className="bg-white border border-rose-200 rounded-xl overflow-hidden mt-3">
                        <div className="divide-y divide-rose-100">
                            {data.eligible.by_agent
                                .filter(a => !a.is_active || a.agent_status !== 'ACTIVE')
                                .map(agent => (
                                    <div key={agent.agent_id} className="px-4 py-3 flex items-center justify-between">
                                        <div>
                                            <span className="font-medium text-slate-800">{agent.agent_name}</span>
                                            <span className="ml-2 text-xs text-slate-500">{agent.agent_email}</span>
                                            <span className="ml-3 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-700">
                                                {agent.agent_status}
                                            </span>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-sm font-semibold text-rose-700">{fmt(agent.amount)}</span>
                                            <span className="text-xs text-slate-500 ml-2">({agent.count} commissions)</span>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    </div>
                </section>
            )}

            {/* ================================================================= */}
            {/* Finance Quick Links                                               */}
            {/* ================================================================= */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b bg-slate-50">
                    <h2 className="font-semibold text-slate-800">Finance Operations</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Manage pay periods, batches, disbursements, and reconciliation</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100">
                    {FINANCE_LINKS.map(link => {
                        const IconComponent = link.icon;
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className="bg-white p-4 flex items-center justify-between hover:bg-slate-50 transition-colors group"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center group-hover:bg-brand-accent/10 transition-colors">
                                        <IconComponent className="h-4 w-4 text-slate-500 group-hover:text-brand-accent transition-colors" />
                                    </div>
                                    <div>
                                        <div className="font-medium text-slate-800 group-hover:text-brand-accent transition-colors">
                                            {link.label}
                                        </div>
                                        <div className="text-xs text-slate-500 mt-0.5">{link.description}</div>
                                    </div>
                                </div>
                                <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-brand-accent transition-colors" />
                            </Link>
                        );
                    })}
                </div>
            </div>

            {/* ================================================================= */}
            {/* Payroll Workflow Guide (Option A — linked steps)                   */}
            {/* ================================================================= */}
            <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-xl p-6">
                <h3 className="font-semibold text-slate-700 mb-1">Payroll Workflow Guide</h3>
                <p className="text-xs text-slate-500 mb-4">Follow these steps to process a payroll cycle. Click each step to navigate to the relevant page.</p>
                <div className="flex flex-wrap gap-2 items-center text-sm text-slate-600">
                    {WORKFLOW_STEPS.map((step, i) => (
                        <React.Fragment key={step.num}>
                            {i > 0 && <ChevronRight className="h-4 w-4 text-slate-300 flex-shrink-0" />}
                            {step.href ? (
                                <Link
                                    href={step.href}
                                    className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 hover:border-brand-accent hover:shadow-sm transition-all group"
                                >
                                    <span className="w-5 h-5 rounded-full bg-brand-accent text-white text-xs flex items-center justify-center font-bold">
                                        {step.num}
                                    </span>
                                    <span className="text-xs font-medium group-hover:text-brand-accent transition-colors">{step.label}</span>
                                </Link>
                            ) : (
                                <div className="flex items-center gap-2 bg-white border border-dashed border-slate-300 rounded-lg px-3 py-2 opacity-70">
                                    <span className="w-5 h-5 rounded-full bg-slate-400 text-white text-xs flex items-center justify-center font-bold">
                                        {step.num}
                                    </span>
                                    <span className="text-xs font-medium text-slate-500">{step.label}</span>
                                </div>
                            )}
                        </React.Fragment>
                    ))}
                </div>
            </div>
        </div>
    );
}

// =============================================================================
// Sub-components
// =============================================================================

function SummaryCard({ title, value, subtitle, icon, color }: {
    title: string;
    value: string;
    subtitle: string;
    icon: React.ReactNode;
    color: 'emerald' | 'amber' | 'slate' | 'blue' | 'indigo' | 'rose';
}) {
    const colors: Record<string, string> = {
        emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200',
        amber: 'bg-amber-50 text-amber-600 border-amber-200',
        slate: 'bg-slate-50 text-slate-600 border-slate-200',
        blue: 'bg-blue-50 text-blue-600 border-blue-200',
        indigo: 'bg-indigo-50 text-indigo-600 border-indigo-200',
        rose: 'bg-rose-50 text-rose-600 border-rose-200',
    };
    const valueColors: Record<string, string> = {
        emerald: 'text-emerald-700',
        amber: 'text-amber-700',
        slate: 'text-slate-700',
        blue: 'text-blue-700',
        indigo: 'text-indigo-700',
        rose: 'text-rose-700',
    };

    return (
        <div className={`rounded-xl border p-4 ${colors[color]} transition-shadow hover:shadow-md`}>
            <div className="flex items-center gap-2 mb-1.5">
                {icon}
                <span className="text-xs font-medium uppercase tracking-wider">{title}</span>
            </div>
            <div className={`text-xl font-bold ${valueColors[color]}`}>{value}</div>
            <div className="text-xs mt-0.5 opacity-70">{subtitle}</div>
        </div>
    );
}

function SectionHeader({ letter, title, subtitle, color }: {
    letter: string;
    title: string;
    subtitle: string;
    color: 'emerald' | 'amber' | 'slate' | 'blue' | 'indigo' | 'rose';
}) {
    const bgColors: Record<string, string> = {
        emerald: 'bg-emerald-600',
        amber: 'bg-amber-600',
        slate: 'bg-slate-600',
        blue: 'bg-blue-600',
        indigo: 'bg-indigo-600',
        rose: 'bg-rose-600',
    };

    return (
        <div className="flex items-center gap-3">
            <span className={`w-7 h-7 rounded-lg ${bgColors[color]} text-white text-sm font-bold flex items-center justify-center`}>
                {letter}
            </span>
            <div>
                <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
                <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
        </div>
    );
}

function PeriodStat({ label, value }: { label: string; value: string }) {
    return (
        <div className="bg-white p-4 text-center">
            <div className="text-xs text-slate-500 uppercase tracking-wider">{label}</div>
            <div className="text-lg font-bold text-slate-800 mt-1">{value}</div>
        </div>
    );
}
