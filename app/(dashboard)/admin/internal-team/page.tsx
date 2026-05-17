'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus } from 'lucide-react';

export default function InternalTeamPage() {
    const [team, setTeam] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Create form state
    const [showCreate, setShowCreate] = useState(false);
    const [fName, setFName] = useState('');
    const [lName, setLName] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('ORG_MANAGER');
    const [reportsTo, setReportsTo] = useState('');
    const [createSubmitting, setCreateSubmitting] = useState(false);
    const [createError, setCreateError] = useState('');
    const [createSuccess, setCreateSuccess] = useState('');

    useEffect(() => {
        fetchTeam();
    }, []);

    async function fetchTeam() {
        setLoading(true);
        try {
            const res = await fetch(`/api/admin/internal-team/users`);
            if (!res.ok) throw new Error('Failed to fetch team');
            const data = await res.json();
            setTeam(data.data?.team || []);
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
        setCreateError('');
        setCreateSuccess('');

        try {
            const res = await fetch('/api/admin/internal-team/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    first_name: fName,
                    last_name: lName,
                    email,
                    membership_role: role,
                    reports_to_user_id: role === 'ORG_AGENT' ? (reportsTo || null) : null
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to create internal user');
            
            setCreateSuccess('User created successfully!');
            setFName(''); setLName(''); setEmail(''); setReportsTo('');
            fetchTeam();
            setShowCreate(false);
        } catch (err: any) {
            setCreateError(err.message);
        } finally {
            setCreateSubmitting(false);
        }
    }

    return (
        <div className="w-full relative space-y-6" data-testid="internal-team-page">
            <EntityHeader 
                title="Meta Coast HQ Internal Team"
                subtitle="Manage direct internal managers and agents."
                actions={
                    <button 
                        onClick={() => setShowCreate(!showCreate)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-brand-navy/90 transition-colors"
                    >
                        {showCreate ? 'Cancel' : <><Plus className="mr-1.5 h-4 w-4" /> Add Internal User</>}
                    </button>
                }
            />

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed overflow-hidden p-8" data-testid="new-internal-form">
                    <h3 className="text-lg font-medium text-slate-800 mb-6">Add Internal User</h3>
                    {createError && <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{createError}</div>}
                    {createSuccess && <div className="mb-4 p-4 bg-emerald-50 text-emerald-700 rounded-md border border-emerald-100 text-sm">{createSuccess}</div>}
                    <form onSubmit={handleCreate} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-2xl">
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">First Name</label>
                            <input required value={fName} onChange={e => setFName(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Last Name</label>
                            <input required value={lName} onChange={e => setLName(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Email</label>
                            <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Internal Role</label>
                            <select value={role} onChange={e => setRole(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="ORG_MANAGER">Internal Manager</option>
                                <option value="ORG_AGENT">Internal Agent</option>
                            </select>
                        </div>
                        {role === 'ORG_AGENT' && (
                            <div className="col-span-2">
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Reports To</label>
                                <select required value={reportsTo} onChange={e => setReportsTo(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                    <option value="">-- Select Internal Manager --</option>
                                    {team.filter(m => m.membership_role === 'ORG_MANAGER').map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="col-span-2 mt-2">
                            <button type="submit" disabled={createSubmitting} className="px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy disabled:opacity-50">
                                {createSubmitting ? 'Creating...' : 'Create User'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading team...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Internal Member</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Email</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Role</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Reports To</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {team.map(member => (
                                <tr key={member.id} className="hover:bg-slate-50/50">
                                    <td className="px-6 py-4 font-medium text-slate-800">
                                        {member.first_name} {member.last_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">{member.email}</td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center rounded-md bg-brand-neutral/10 px-2 py-1 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-500/10">
                                            {member.role === 'ADMIN' ? 'Master Admin' : member.membership_role === 'ORG_MANAGER' ? 'Internal Manager' : 'Internal Agent'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {member.manager_first_name ? `${member.manager_first_name} ${member.manager_last_name}` : 'N/A'}
                                    </td>
                                    <td className="px-6 py-4 text-right space-x-3">
                                        {member.role !== 'ADMIN' && (
                                            <a href={`/admin/internal-team/comp?userId=${member.id}`} className="text-[12px] font-medium text-brand-navy hover:underline">
                                                Manage Comp
                                            </a>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {team.length === 0 && (
                                <tr>
                                    <td colSpan={5} className="px-6 py-8 text-center text-slate-400">No internal team members found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}
