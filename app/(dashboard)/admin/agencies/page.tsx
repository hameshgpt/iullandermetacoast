'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';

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

export default function AdminAgenciesPage() {
    const [agencies, setAgencies] = useState<AgencyRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const router = useRouter();

    // Form
    const [name, setName] = useState('');
    const [legalName, setLegalName] = useState('');
    const [orgType, setOrgType] = useState('DOWNLINE_AGENCY');
    const [createSubmitting, setCreateSubmitting] = useState(false);

    useEffect(() => {
        fetchAgencies();
    }, []);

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
            // Find Meta Coast root to set as parent automatically
            const rootOrg = agencies.find(a => a.org_type === 'MASTER_AGENCY');
            const parentId = rootOrg ? rootOrg.id : null;

            const res = await fetch('/api/admin/agencies', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    name, 
                    legal_name: legalName, 
                    org_type: orgType,
                    parent_organization_id: parentId
                })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error?.message || 'Failed to create');
            }
            const data = await res.json();
            router.push(`/admin/agencies/${data.agency.id}/contracts`);
        } catch (err: any) {
            alert(err.message);
        } finally {
            setCreateSubmitting(false);
        }
    }

    async function toggleStatus(id: string, currentStatus: boolean) {
        if (!confirm(`Are you sure you want to ${currentStatus ? 'disable' : 'reactivate'} this agency?`)) return;
        try {
            const res = await fetch(`/api/admin/agencies/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_active: !currentStatus })
            });
            if (!res.ok) throw new Error('Failed to update status');
            fetchAgencies();
        } catch (err: any) {
            alert(err.message);
        }
    }

    if (loading) return <div className="p-8 text-slate-500">Loading directory...</div>;

    return (
        <div className="w-full relative space-y-6" data-testid="admin-agencies-page">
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

            {!showCreate && agencies.filter(a => a.org_type !== 'MASTER_AGENCY').length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-slate-900 border border-slate-800 border-dashed rounded-2xl">
                    <div className="w-12 h-12 bg-brand-navy/10 rounded-xl flex items-center justify-center mb-4">
                        <Plus className="w-6 h-6 text-brand-navy/60" />
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100 mb-1">No agencies yet</h3>
                    <p className="text-[13px] text-slate-500 mb-6 text-center max-w-md">
                        No agencies yet. Create your first downline agency to begin setting comp schedules, inviting agency owners, and onboarding managers/agents.
                    </p>
                    <button 
                        onClick={() => setShowCreate(true)}
                        className="px-5 py-2.5 bg-brand-navy text-white text-[13px] font-medium rounded-lg shadow-sm hover:bg-slate-800 transition-colors"
                    >
                        Create Agency
                    </button>
                </div>
            ) : (
                <div className="bg-slate-900 rounded-2xl border border-slate-800 sys-tbl-shell overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-500 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Organization</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Type</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Hierarchy</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Controls</th>
                            </tr>
                        </thead>
                        <tbody className="bg-transparent divide-y divide-slate-800">
                            {agencies.map(a => (
                                <tr key={a.id} className="hover:bg-slate-800/40 transition-colors duration-200">
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-[14px] text-slate-200 tracking-tight">{a.name}</div>
                                        <div className="text-[12px] font-normal text-slate-500 mt-0.5">{a.legal_name || 'No Legal Name'}</div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex px-2.5 py-1 rounded-md text-[11px] font-medium border ${a.org_type === 'MASTER_AGENCY' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                                            {a.org_type}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-[13px] text-slate-400">
                                            {a.parent_name ? `Reports to: ${a.parent_name}` : 'Root Node'}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        {a.is_active ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                                Active
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-800 text-slate-500 border border-slate-700">
                                                Disabled
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4 text-right space-x-2">
                                        <button 
                                            onClick={() => toggleStatus(a.id, a.is_active)} 
                                            className={`text-[12px] font-medium px-3 py-1.5 rounded-md shadow-sm transition-colors border ${a.is_active ? 'text-red-400 hover:text-red-300 bg-slate-800 hover:bg-red-500/10 border-red-500/30' : 'text-slate-400 hover:text-slate-300 bg-slate-800 hover:bg-slate-700 border-slate-700'}`}
                                        >
                                            {a.is_active ? 'Disable' : 'Reactivate'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            )}
        </div>
    );
}
