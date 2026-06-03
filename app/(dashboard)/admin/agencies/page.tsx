'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus, ChevronRight, Building2, Users, FileSpreadsheet, Shield, CheckCircle2, X, AlertTriangle, Eye, Pencil, Power } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type AgencyRow = {
    id: string;
    name: string;
    legal_name: string | null;
    org_type: string;
    parent_organization_id: string | null;
    owner_user_id: string | null;
    is_active: boolean;
    created_at: string;
    parent_name: string | null;
    owner_first: string | null;
    owner_last: string | null;
};

type Toast = { id: number; type: 'success' | 'error'; message: string };
let toastCounter = 0;

export default function AdminAgenciesPage() {
    const [agencies, setAgencies] = useState<AgencyRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [toasts, setToasts] = useState<Toast[]>([]);
    const router = useRouter();

    // Edit modal state
    const [editAgency, setEditAgency] = useState<AgencyRow | null>(null);
    const [editName, setEditName] = useState('');
    const [editLegalName, setEditLegalName] = useState('');
    const [editSaving, setEditSaving] = useState(false);

    // Create form
    const [name, setName] = useState('');
    const [legalName, setLegalName] = useState('');
    const [orgType, setOrgType] = useState('DOWNLINE_AGENCY');
    const [createSubmitting, setCreateSubmitting] = useState(false);

    // Busy state for disable/enable
    const [busyId, setBusyId] = useState<string | null>(null);

    function showToast(type: 'success' | 'error', message: string) {
        const id = ++toastCounter;
        setToasts(prev => [...prev, { id, type, message }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4500);
    }

    useEffect(() => { fetchAgencies(); }, []);

    async function fetchAgencies() {
        try {
            const res = await fetch('/api/admin/agencies');
            if (!res.ok) throw new Error('Failed to fetch agencies');
            const data = await res.json();
            setAgencies(data.agencies || []);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (createSubmitting) return;
        setCreateSubmitting(true);
        try {
            const rootOrg = agencies.find(a => a.org_type === 'MASTER_AGENCY');
            const parentId = rootOrg ? rootOrg.id : null;
            const res = await fetch('/api/admin/agencies', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, legal_name: legalName, org_type: orgType, parent_organization_id: parentId })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error?.message || 'Failed to create');
            }
            const data = await res.json();
            showToast('success', `Agency "${name}" created.`);
            router.push(`/admin/agencies/${data.agency.id}/contracts`);
        } catch (err: any) {
            showToast('error', err.message);
        } finally {
            setCreateSubmitting(false);
        }
    }

    async function toggleStatus(agency: AgencyRow) {
        // Protect master agency
        if (agency.org_type === 'MASTER_AGENCY') {
            showToast('error', 'Cannot disable the master agency. This is a protected root organization.');
            return;
        }

        const action = agency.is_active ? 'disable' : 'reactivate';
        if (!confirm(
            agency.is_active
                ? `Disable "${agency.name}"?\n\nThis disables the agency for new activity but preserves all historical records (clients, policies, commissions, payroll).`
                : `Reactivate "${agency.name}"?\n\nThis restores the agency for active operations.`
        )) return;

        setBusyId(agency.id);
        try {
            const res = await fetch(`/api/admin/agencies/${agency.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_active: !agency.is_active })
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({ error: { message: `Server returned ${res.status}` } }));
                throw new Error(data.error?.message || 'Failed to update status');
            }
            showToast('success', agency.is_active
                ? `"${agency.name}" disabled. Historical records preserved.`
                : `"${agency.name}" reactivated.`
            );
            fetchAgencies();
        } catch (err: any) {
            showToast('error', err.message);
        } finally {
            setBusyId(null);
        }
    }

    function openEditModal(agency: AgencyRow) {
        setEditAgency(agency);
        setEditName(agency.name);
        setEditLegalName(agency.legal_name || '');
    }

    async function handleEditSave() {
        if (!editAgency || editSaving) return;
        setEditSaving(true);
        try {
            const res = await fetch(`/api/admin/agencies/${editAgency.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: editName, legal_name: editLegalName || null })
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({ error: { message: `Server returned ${res.status}` } }));
                throw new Error(data.error?.message || 'Failed to update');
            }
            showToast('success', `"${editName}" updated.`);
            setEditAgency(null);
            fetchAgencies();
        } catch (err: any) {
            showToast('error', err.message);
        } finally {
            setEditSaving(false);
        }
    }

    if (loading) return <div className="p-8 text-slate-500">Loading directory...</div>;

    const downlineAgencies = agencies.filter(a => a.org_type !== 'MASTER_AGENCY');
    const masterAgency = agencies.find(a => a.org_type === 'MASTER_AGENCY');

    return (
        <div className="w-full relative space-y-6" data-testid="admin-agencies-page">
            {/* Toast container */}
            <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
                {toasts.map(toast => (
                    <div
                        key={toast.id}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-2xl border animate-in slide-in-from-top-2 duration-300 ${
                            toast.type === 'success'
                                ? 'bg-emerald-950/90 border-emerald-800/50 text-emerald-200'
                                : 'bg-rose-950/90 border-rose-800/50 text-rose-200'
                        }`}
                    >
                        {toast.type === 'success'
                            ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                            : <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                        }
                        <span className="text-[13px] font-medium flex-1">{toast.message}</span>
                        <button onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))} className="text-slate-500 hover:text-slate-300">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                ))}
            </div>

            {/* Edit Modal */}
            {editAgency && (
                <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
                        <div className="p-6 border-b border-slate-800 bg-slate-950/60 flex items-center justify-between">
                            <h3 className="text-base font-semibold text-slate-100">Edit Agency</h3>
                            <button onClick={() => setEditAgency(null)} className="text-slate-500 hover:text-slate-300"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5 uppercase tracking-wider">Agency Name</label>
                                <input
                                    value={editName}
                                    onChange={e => setEditName(e.target.value)}
                                    className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5 uppercase tracking-wider">Legal Entity Name</label>
                                <input
                                    value={editLegalName}
                                    onChange={e => setEditLegalName(e.target.value)}
                                    placeholder="Optional"
                                    className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5 uppercase tracking-wider">Organization Type</label>
                                <input disabled value={editAgency.org_type} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-500 outline-none cursor-not-allowed" />
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5 uppercase tracking-wider">Parent Org</label>
                                <input disabled value={editAgency.parent_name || 'Root Node'} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-500 outline-none cursor-not-allowed" />
                            </div>
                        </div>
                        <div className="p-6 border-t border-slate-800 flex items-center justify-end gap-3">
                            <button onClick={() => setEditAgency(null)} className="px-4 py-2 text-sm font-medium text-slate-400 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors">Cancel</button>
                            <button onClick={handleEditSave} disabled={editSaving || !editName.trim()} className="px-5 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors disabled:opacity-50 shadow-sm">
                                {editSaving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <EntityHeader
                title="Agencies"
                subtitle="Downline organizational hierarchy and master portfolios."
                actions={
                    <button
                        onClick={() => setShowCreate(!showCreate)}
                        className="inline-flex items-center justify-center rounded-md bg-slate-800 border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 shadow-sm hover:bg-slate-700 hover:text-slate-100 transition-colors"
                    >
                        {showCreate ? 'Cancel Session' : <><Plus className="mr-1.5 h-4 w-4 text-slate-500" /> New Agency</>}
                    </button>
                }
            />

            {error && <div className="p-4 bg-red-500/10 text-red-400 rounded-md border border-red-500/30 text-sm font-medium">{error}</div>}

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-slate-700 border-dashed sys-tbl-shell overflow-hidden p-8 relative">
                    <h3 className="text-lg font-medium text-slate-200 mb-6">Provision Agency</h3>
                    <form onSubmit={handleCreate} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-2xl">
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Common Name</label>
                            <input required value={name} onChange={e => setName(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Legal Entity Name</label>
                            <input value={legalName} onChange={e => setLegalName(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all" placeholder="Optional..." />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Organization Type</label>
                            <select value={orgType} onChange={e => setOrgType(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] bg-slate-800 text-slate-200 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all">
                                <option value="DOWNLINE_AGENCY">DOWNLINE_AGENCY</option>
                                <option value="MASTER_AGENCY">MASTER_AGENCY</option>
                            </select>
                        </div>
                        <div className="col-span-2 mt-4">
                            <button type="submit" disabled={createSubmitting} className="w-full sm:w-auto px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm">
                                {createSubmitting ? 'Provisioning...' : 'Create Agency'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Master Agency card */}
            {masterAgency && (
                <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                            <Shield className="w-5 h-5 text-amber-400" />
                        </div>
                        <div>
                            <div className="font-semibold text-slate-100 text-sm">{masterAgency.name}</div>
                            <div className="text-[12px] text-slate-500">{masterAgency.legal_name || 'Master Agency'} · Root Organization</div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            MASTER_AGENCY
                        </span>
                        <Link
                            href={`/admin/agencies/${masterAgency.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium text-slate-300 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 hover:text-slate-100 transition-colors"
                        >
                            <Eye className="w-3.5 h-3.5" /> View
                        </Link>
                    </div>
                </div>
            )}

            {/* Downline Agencies */}
            {!showCreate && downlineAgencies.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-slate-900 border border-slate-800 border-dashed rounded-2xl">
                    <div className="w-12 h-12 bg-brand-navy/10 rounded-xl flex items-center justify-center mb-4">
                        <Plus className="w-6 h-6 text-brand-navy/60" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100 mb-1">No downline agencies yet</h3>
                    <p className="text-[13px] text-slate-500 mb-6 text-center max-w-md">
                        Create your first downline agency to begin setting comp schedules, inviting agency owners, and onboarding managers/agents.
                    </p>
                    <button
                        onClick={() => setShowCreate(true)}
                        className="px-5 py-2.5 bg-brand-navy text-white text-[13px] font-medium rounded-lg shadow-sm hover:bg-slate-800 transition-colors"
                    >
                        Create Agency
                    </button>
                </div>
            ) : downlineAgencies.length > 0 && (
                <div className="bg-slate-900 rounded-2xl border border-slate-800 sys-tbl-shell overflow-hidden shadow-xl">
                    <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/60">
                        <h3 className="text-sm font-semibold text-slate-300">Downline Agencies</h3>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left align-middle border-collapse">
                            <thead className="bg-slate-950/40 border-b border-slate-800 text-slate-500 font-medium tracking-wide text-[11px] uppercase">
                                <tr>
                                    <th className="px-6 py-3">Organization</th>
                                    <th className="px-6 py-3">Hierarchy</th>
                                    <th className="px-6 py-3">Owner</th>
                                    <th className="px-6 py-3">Status</th>
                                    <th className="px-6 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-transparent divide-y divide-slate-800">
                                {downlineAgencies.map(a => {
                                    const isBusy = busyId === a.id;
                                    return (
                                        <tr key={a.id} className="hover:bg-slate-800/40 transition-colors duration-200 group">
                                            {/* Clickable name */}
                                            <td className="px-6 py-4">
                                                <Link href={`/admin/agencies/${a.id}`} className="group/link">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0 group-hover/link:border-blue-500/50 transition-colors">
                                                            <Building2 className="w-4 h-4 text-slate-500 group-hover/link:text-blue-400 transition-colors" />
                                                        </div>
                                                        <div>
                                                            <div className="font-medium text-[14px] text-slate-200 tracking-tight group-hover/link:text-blue-400 transition-colors flex items-center gap-1.5">
                                                                {a.name}
                                                                <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover/link:text-blue-400 transition-colors" />
                                                            </div>
                                                            <div className="text-[12px] font-normal text-slate-500 mt-0.5">{a.legal_name || 'No legal name set'}</div>
                                                        </div>
                                                    </div>
                                                </Link>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-[13px] text-slate-400">
                                                    {a.parent_name ? `↳ ${a.parent_name}` : 'Root Node'}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {a.owner_first ? (
                                                    <span className="text-[13px] text-slate-300">{a.owner_first} {a.owner_last}</span>
                                                ) : (
                                                    <span className="text-[12px] text-amber-500/80 italic">No owner</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                {a.is_active ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div> Active
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div> Disabled
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Link
                                                        href={`/admin/agencies/${a.id}`}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-slate-400 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
                                                        title="View agency overview, checklist, and invite status"
                                                    >
                                                        <Eye className="w-3.5 h-3.5" /> View
                                                    </Link>
                                                    <button
                                                        onClick={() => openEditModal(a)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-blue-400 hover:text-blue-300 bg-slate-800 hover:bg-blue-500/10 border border-slate-700 hover:border-blue-500/30 rounded-md transition-colors"
                                                        title="Edit agency name and legal entity"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" /> Edit
                                                    </button>
                                                    <Link
                                                        href={`/admin/agencies/${a.id}/team`}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-slate-400 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
                                                        title="Manage team members and invites"
                                                    >
                                                        <Users className="w-3.5 h-3.5" /> Team
                                                    </Link>
                                                    <Link
                                                        href={`/admin/agencies/${a.id}/contracts`}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium text-slate-400 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors"
                                                        title="Agency compensation schedule"
                                                    >
                                                        <FileSpreadsheet className="w-3.5 h-3.5" /> Comp
                                                    </Link>
                                                    <button
                                                        onClick={() => toggleStatus(a)}
                                                        disabled={isBusy}
                                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-medium rounded-md border transition-colors ${
                                                            isBusy
                                                                ? 'opacity-50 cursor-not-allowed text-slate-500 bg-slate-800 border-slate-700'
                                                                : a.is_active
                                                                    ? 'text-red-400 hover:text-red-300 bg-slate-800 hover:bg-red-500/10 border-slate-700 hover:border-red-500/30'
                                                                    : 'text-emerald-400 hover:text-emerald-300 bg-slate-800 hover:bg-emerald-500/10 border-slate-700 hover:border-emerald-500/30'
                                                        }`}
                                                        title={a.is_active ? 'Disable agency (preserves history)' : 'Reactivate agency'}
                                                    >
                                                        <Power className="w-3.5 h-3.5" />
                                                        {isBusy ? '...' : a.is_active ? 'Disable' : 'Enable'}
                                                    </button>
                                                </div>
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
    );
}
