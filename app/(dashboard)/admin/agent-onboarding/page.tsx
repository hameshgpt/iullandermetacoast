'use client';

import React, { useState, useRef } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Upload, Users, Search, Send, Check, X, AlertTriangle, ArrowLeft, FileText, Copy, ChevronDown, Loader2 } from 'lucide-react';

type AgentInput = {
    first_name: string;
    last_name: string;
    email?: string;
    role?: string;
    send_invite?: boolean;
    aliases?: string[];
};

type MatchResult = {
    input: AgentInput;
    action: 'UPGRADE_EXISTING' | 'CREATE_NEW' | 'SKIP_CONFLICT' | 'AMBIGUOUS_REVIEW';
    matched_user_id: string | null;
    matched_user_name: string | null;
    match_type: string | null;
    existing_data: {
        policies: number;
        ap: number;
        calls: number;
        aliases: string[];
        org: string | null;
        login_status: string;
    } | null;
    will_send_invite: boolean;
    warnings: string[];
    executed?: boolean;
    result_user_id?: string;
    invite_url?: string;
};

type Summary = {
    total: number;
    upgrades: number;
    new_users: number;
    conflicts: number;
    ambiguous: number;
    invites_to_send?: number;
    executed?: number;
    skipped?: number;
    invites_sent?: number;
};

export default function BulkAgentOnboardingPage() {
    const [step, setStep] = useState<'INPUT' | 'PREVIEW' | 'EXECUTING' | 'DONE'>('INPUT');
    const [agents, setAgents] = useState<AgentInput[]>([{ first_name: '', last_name: '', email: '', send_invite: false }]);
    const [results, setResults] = useState<MatchResult[]>([]);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [copiedLinks, setCopiedLinks] = useState<Set<number>>(new Set());
    const fileRef = useRef<HTMLInputElement>(null);

    function addRow() {
        setAgents(prev => [...prev, { first_name: '', last_name: '', email: '', send_invite: false }]);
    }

    function removeRow(idx: number) {
        if (agents.length <= 1) return;
        setAgents(prev => prev.filter((_, i) => i !== idx));
    }

    function updateRow(idx: number, field: keyof AgentInput, value: any) {
        setAgents(prev => prev.map((a, i) => i === idx ? { ...a, [field]: value } : a));
    }

    function handleCSV(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const text = ev.target?.result as string;
            const lines = text.split('\n').filter(l => l.trim());
            if (lines.length < 2) { alert('CSV must have at least a header row and one data row'); return; }

            const header = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/['"]/g, ''));
            const fnIdx = header.findIndex(h => h.includes('first'));
            const lnIdx = header.findIndex(h => h.includes('last'));
            const emIdx = header.findIndex(h => h.includes('email'));
            const invIdx = header.findIndex(h => h.includes('invite') || h.includes('send'));

            if (fnIdx === -1 || lnIdx === -1) { alert('CSV must contain first_name and last_name columns'); return; }

            const parsed: AgentInput[] = [];
            for (let i = 1; i < lines.length; i++) {
                const cols = lines[i].split(',').map(c => c.trim().replace(/['"]/g, ''));
                if (!cols[fnIdx] && !cols[lnIdx]) continue;
                parsed.push({
                    first_name: cols[fnIdx] || '',
                    last_name: cols[lnIdx] || '',
                    email: emIdx >= 0 ? cols[emIdx] : '',
                    send_invite: invIdx >= 0 ? ['yes', 'true', '1'].includes(cols[invIdx]?.toLowerCase()) : false
                });
            }

            if (parsed.length === 0) { alert('No valid rows found in CSV'); return; }
            setAgents(parsed);
        };
        reader.readAsText(file);
        e.target.value = '';
    }

    async function runPreview() {
        const validAgents = agents.filter(a => a.first_name.trim() && a.last_name.trim());
        if (validAgents.length === 0) { setError('Add at least one agent with first and last name'); return; }

        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/admin/users/bulk-onboard', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ preview: true, agents: validAgents })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Preview failed');
            setResults(data.results);
            setSummary(data.summary);
            setStep('PREVIEW');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function executeOnboarding() {
        setStep('EXECUTING');
        setError('');
        try {
            const validAgents = agents.filter(a => a.first_name.trim() && a.last_name.trim());
            const res = await fetch('/api/admin/users/bulk-onboard', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ preview: false, agents: validAgents })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Execution failed');
            setResults(data.results);
            setSummary(data.summary);
            setStep('DONE');
        } catch (err: any) {
            setError(err.message);
            setStep('PREVIEW');
        }
    }

    function copyLink(idx: number, url: string) {
        navigator.clipboard.writeText(url);
        setCopiedLinks(prev => { const s = new Set(Array.from(prev)); s.add(idx); return s; });
        setTimeout(() => setCopiedLinks(prev => { const n = new Set(Array.from(prev)); n.delete(idx); return n; }), 3000);
    }

    function getActionBadge(action: string) {
        switch (action) {
            case 'UPGRADE_EXISTING':
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"><Users className="w-2.5 h-2.5" /> Upgrade Existing</span>;
            case 'CREATE_NEW':
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">+ Create New</span>;
            case 'SKIP_CONFLICT':
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/20"><X className="w-2.5 h-2.5" /> Conflict</span>;
            case 'AMBIGUOUS_REVIEW':
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20"><AlertTriangle className="w-2.5 h-2.5" /> Review</span>;
            default:
                return null;
        }
    }

    return (
        <div className="w-full relative space-y-6" data-testid="bulk-agent-onboarding-page">
            <EntityHeader
                title="Bulk Agent Onboarding"
                subtitle="Upload or manually enter agents to onboard. Existing reporting identities will be matched and upgraded."
                actions={
                    <div className="flex space-x-3">
                        <a href="/admin/users" className="inline-flex items-center justify-center rounded-md bg-slate-900 border border-slate-800 px-4 py-2 text-[13px] font-medium text-slate-300 shadow-xl hover:bg-slate-800/40 transition-colors">
                            <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to User Management
                        </a>
                    </div>
                }
            />

            {error && <div className="p-4 bg-red-500/10 text-red-400 rounded-md border border-red-500/20 text-sm font-medium">{error}</div>}

            {/* STEP 1: INPUT */}
            {step === 'INPUT' && (
                <>
                    {/* CSV Upload */}
                    <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed sys-tbl-shell p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-base font-medium text-slate-200">Import from CSV</h3>
                                <p className="text-[13px] text-slate-400 mt-0.5">Upload a CSV with columns: first_name, last_name, email, send_invite</p>
                            </div>
                            <div className="flex gap-2">
                                <input type="file" accept=".csv" ref={fileRef} onChange={handleCSV} className="hidden" />
                                <button onClick={() => fileRef.current?.click()} className="inline-flex items-center px-4 py-2 text-[13px] font-medium text-white bg-brand-navy hover:bg-slate-800 rounded-md transition-colors shadow-sm">
                                    <Upload className="mr-1.5 h-4 w-4" /> Upload CSV
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Manual Entry Table */}
                    <div className="bg-transparent rounded-2xl border border-slate-800 border-dashed sys-tbl-shell overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
                            <h3 className="text-sm font-medium text-slate-300">Agent List ({agents.length} entries)</h3>
                            <button onClick={addRow} className="text-[12px] font-medium text-brand-navy hover:text-slate-100 flex items-center gap-1">
                                + Add Row
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle border-collapse">
                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                    <tr>
                                        <th className="px-4 py-3 w-8">#</th>
                                        <th className="px-4 py-3">First Name *</th>
                                        <th className="px-4 py-3">Last Name *</th>
                                        <th className="px-4 py-3">Email</th>
                                        <th className="px-4 py-3 text-center">Send Invite</th>
                                        <th className="px-4 py-3 w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {agents.map((agent, idx) => (
                                        <tr key={idx} className="hover:bg-slate-800/40">
                                            <td className="px-4 py-2 text-[12px] text-slate-400">{idx + 1}</td>
                                            <td className="px-4 py-2">
                                                <input
                                                    value={agent.first_name}
                                                    onChange={e => updateRow(idx, 'first_name', e.target.value)}
                                                    placeholder="First name"
                                                    className="w-full border border-slate-700 rounded-md px-2.5 py-1.5 text-[13px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:border-brand-navy outline-none"
                                                />
                                            </td>
                                            <td className="px-4 py-2">
                                                <input
                                                    value={agent.last_name}
                                                    onChange={e => updateRow(idx, 'last_name', e.target.value)}
                                                    placeholder="Last name"
                                                    className="w-full border border-slate-700 rounded-md px-2.5 py-1.5 text-[13px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:border-brand-navy outline-none"
                                                />
                                            </td>
                                            <td className="px-4 py-2">
                                                <input
                                                    value={agent.email || ''}
                                                    onChange={e => updateRow(idx, 'email', e.target.value)}
                                                    placeholder="agent@example.com"
                                                    type="email"
                                                    className="w-full border border-slate-700 rounded-md px-2.5 py-1.5 text-[13px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:border-brand-navy outline-none"
                                                />
                                            </td>
                                            <td className="px-4 py-2 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={!!agent.send_invite}
                                                    onChange={e => updateRow(idx, 'send_invite', e.target.checked)}
                                                    className="accent-brand-navy w-4 h-4"
                                                    disabled={!agent.email?.trim()}
                                                />
                                            </td>
                                            <td className="px-4 py-2">
                                                {agents.length > 1 && (
                                                    <button onClick={() => removeRow(idx)} className="text-slate-400 hover:text-red-500 transition-colors">
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-6 py-4 border-t border-slate-800 flex justify-between items-center">
                            <button onClick={addRow} className="text-[13px] font-medium text-slate-400 hover:text-slate-300">+ Add Another Agent</button>
                            <button
                                onClick={runPreview}
                                disabled={loading || !agents.some(a => a.first_name.trim() && a.last_name.trim())}
                                className="inline-flex items-center px-6 py-2.5 text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800 rounded-md transition-colors shadow-sm disabled:opacity-50"
                            >
                                {loading ? <><Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Checking...</> : <><Search className="mr-1.5 h-4 w-4" /> Preview &amp; Match</>}
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* STEP 2: PREVIEW */}
            {step === 'PREVIEW' && summary && (
                <>
                    {/* Summary Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                        <div className="bg-slate-900 rounded-xl border border-slate-800 p-4">
                            <div className="text-[11px] font-medium text-slate-400 tracking-wide">TOTAL</div>
                            <div className="text-2xl font-semibold text-slate-200 mt-1">{summary.total}</div>
                        </div>
                        <div className="bg-emerald-500/10 rounded-xl border border-emerald-500/20 p-4">
                            <div className="text-[11px] font-medium text-emerald-400 tracking-wide">UPGRADES</div>
                            <div className="text-2xl font-semibold text-emerald-400 mt-1">{summary.upgrades}</div>
                        </div>
                        <div className="bg-blue-500/10 rounded-xl border border-blue-500/20 p-4">
                            <div className="text-[11px] font-medium text-blue-400 tracking-wide">NEW USERS</div>
                            <div className="text-2xl font-semibold text-blue-400 mt-1">{summary.new_users}</div>
                        </div>
                        <div className="bg-red-500/10 rounded-xl border border-red-500/20 p-4">
                            <div className="text-[11px] font-medium text-red-400 tracking-wide">CONFLICTS</div>
                            <div className="text-2xl font-semibold text-red-400 mt-1">{summary.conflicts}</div>
                        </div>
                        <div className="bg-amber-500/10 rounded-xl border border-amber-500/20 p-4">
                            <div className="text-[11px] font-medium text-amber-400 tracking-wide">REVIEW</div>
                            <div className="text-2xl font-semibold text-amber-400 mt-1">{summary.ambiguous}</div>
                        </div>
                    </div>

                    {/* Results Table */}
                    <div className="bg-transparent rounded-2xl border border-slate-800 border-dashed sys-tbl-shell overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-800">
                            <h3 className="text-sm font-medium text-slate-300">Match Preview</h3>
                            <p className="text-[12px] text-slate-400 mt-0.5">Review matches before executing. Conflicts and ambiguous matches will be skipped.</p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle border-collapse">
                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                    <tr>
                                        <th className="px-4 py-3">Agent Name</th>
                                        <th className="px-4 py-3">Email</th>
                                        <th className="px-4 py-3">Action</th>
                                        <th className="px-4 py-3">Match</th>
                                        <th className="px-4 py-3">Existing Data</th>
                                        <th className="px-4 py-3">Invite</th>
                                        <th className="px-4 py-3">Warnings</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {results.map((r, idx) => (
                                        <tr key={idx} className={`${r.action === 'SKIP_CONFLICT' ? 'bg-red-500/10' : r.action === 'AMBIGUOUS_REVIEW' ? 'bg-amber-500/10' : 'hover:bg-slate-800/40'}`}>
                                            <td className="px-4 py-3">
                                                <div className="font-medium text-[13px] text-slate-200">{r.input.first_name} {r.input.last_name}</div>
                                            </td>
                                            <td className="px-4 py-3 text-[13px] text-slate-400">{r.input.email || <span className="text-slate-400 italic">none</span>}</td>
                                            <td className="px-4 py-3">{getActionBadge(r.action)}</td>
                                            <td className="px-4 py-3">
                                                {r.matched_user_name ? (
                                                    <div>
                                                        <div className="text-[13px] font-medium text-slate-300">{r.matched_user_name}</div>
                                                        <div className="text-[11px] text-slate-400">{r.match_type}</div>
                                                    </div>
                                                ) : <span className="text-[12px] text-slate-400">—</span>}
                                            </td>
                                            <td className="px-4 py-3">
                                                {r.existing_data ? (
                                                    <div className="text-[11px] text-slate-400 space-y-0.5">
                                                        <div>{r.existing_data.policies} policies • ${r.existing_data.ap.toLocaleString()} AP</div>
                                                        <div>{r.existing_data.calls} calls</div>
                                                        {r.existing_data.aliases.length > 0 && <div className="text-slate-400">Aliases: {r.existing_data.aliases.join(', ')}</div>}
                                                    </div>
                                                ) : <span className="text-[12px] text-slate-400">—</span>}
                                            </td>
                                            <td className="px-4 py-3">
                                                {r.will_send_invite ? (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20"><Send className="w-2.5 h-2.5" /> Yes</span>
                                                ) : <span className="text-[12px] text-slate-400">No</span>}
                                            </td>
                                            <td className="px-4 py-3">
                                                {r.warnings.length > 0 ? (
                                                    <div className="text-[11px] text-amber-400">{r.warnings.join('; ')}</div>
                                                ) : <span className="text-[12px] text-emerald-400">✓</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-6 py-4 border-t border-slate-800 flex justify-between items-center">
                            <button onClick={() => setStep('INPUT')} className="text-[13px] font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1">
                                <ArrowLeft className="w-3.5 h-3.5" /> Back to Edit
                            </button>
                            <div className="flex gap-3">
                                <button onClick={() => setStep('INPUT')} className="px-4 py-2.5 text-[13px] font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors">Cancel</button>
                                <button
                                    onClick={executeOnboarding}
                                    disabled={!results.some(r => r.action === 'UPGRADE_EXISTING' || r.action === 'CREATE_NEW')}
                                    className="inline-flex items-center px-6 py-2.5 text-[13px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-colors shadow-sm disabled:opacity-50"
                                >
                                    <Check className="mr-1.5 h-4 w-4" /> Execute Onboarding ({results.filter(r => r.action === 'UPGRADE_EXISTING' || r.action === 'CREATE_NEW').length} agents)
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* STEP 3: EXECUTING */}
            {step === 'EXECUTING' && (
                <div className="flex items-center justify-center py-20">
                    <div className="text-center">
                        <Loader2 className="w-10 h-10 text-brand-navy animate-spin mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-slate-200 mb-1">Executing Onboarding...</h3>
                        <p className="text-sm text-slate-400">Creating users, sending invites, preserving data...</p>
                    </div>
                </div>
            )}

            {/* STEP 4: DONE */}
            {step === 'DONE' && summary && (
                <>
                    {/* Success Banner */}
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-6">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                                <Check className="w-5 h-5 text-emerald-400" />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-emerald-400">Onboarding Complete</h3>
                                <p className="text-sm text-emerald-400">
                                    {summary.executed} agents processed • {summary.upgrades} upgraded • {summary.new_users} created • {summary.invites_sent || 0} invites sent
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Results Table */}
                    <div className="bg-transparent rounded-2xl border border-slate-800 border-dashed sys-tbl-shell overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-800">
                            <h3 className="text-sm font-medium text-slate-300">Execution Results</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left align-middle border-collapse">
                                <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                                    <tr>
                                        <th className="px-4 py-3">Agent</th>
                                        <th className="px-4 py-3">Action</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">User ID</th>
                                        <th className="px-4 py-3">Invite Link</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-800">
                                    {results.map((r, idx) => (
                                        <tr key={idx} className="hover:bg-slate-800/40">
                                            <td className="px-4 py-3 font-medium text-[13px] text-slate-200">{r.input.first_name} {r.input.last_name}</td>
                                            <td className="px-4 py-3">{getActionBadge(r.action)}</td>
                                            <td className="px-4 py-3">
                                                {r.executed ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400"><Check className="w-3 h-3" /> Done</span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400"><X className="w-3 h-3" /> Skipped</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-[11px] font-mono text-slate-400">{r.result_user_id?.substring(0, 8) || '—'}</td>
                                            <td className="px-4 py-3">
                                                {r.invite_url ? (
                                                    <button onClick={() => copyLink(idx, r.invite_url!)} className="text-[12px] font-medium text-brand-navy hover:text-slate-200 flex items-center gap-1">
                                                        {copiedLinks.has(idx) ? <><Check className="w-3 h-3 text-emerald-400" /> Copied</> : <><Copy className="w-3 h-3" /> Copy Link</>}
                                                    </button>
                                                ) : <span className="text-[12px] text-slate-400">—</span>}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-6 py-4 border-t border-slate-800 flex justify-between items-center">
                            <a href="/admin/users" className="text-[13px] font-medium text-brand-navy hover:text-slate-200 flex items-center gap-1">
                                <ArrowLeft className="w-3.5 h-3.5" /> Go to User Management
                            </a>
                            <button onClick={() => { setStep('INPUT'); setAgents([{ first_name: '', last_name: '', email: '', send_invite: false }]); setResults([]); setSummary(null); }} className="px-4 py-2.5 text-[13px] font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors">
                                Start New Batch
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
