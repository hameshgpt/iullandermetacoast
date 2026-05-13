'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { exportToCsv } from '@/lib/utils/export';
import { Plus } from 'lucide-react';

export default function AgencyTeamPage() {
    const [team, setTeam] = useState<any[]>([]);
    const [totalCount, setTotalCount] = useState(0);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const limit = 50;

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    // Create form state
    const [showCreate, setShowCreate] = useState(false);
    const [fName, setFName] = useState('');
    const [lName, setLName] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('ORG_AGENT');
    const [reportsTo, setReportsTo] = useState('');
    const [createSubmitting, setCreateSubmitting] = useState(false);
    const [createError, setCreateError] = useState('');
    const [createSuccess, setCreateSuccess] = useState('');
    const [inviteUrl, setInviteUrl] = useState('');

    useEffect(() => {
        fetchTeam();
    }, [page, search]);

    async function fetchTeam() {
        setLoading(true);
        try {
            const res = await fetch(`/api/agency/team?limit=${limit}&offset=${page * limit}&search=${encodeURIComponent(search)}`);
            if (!res.ok) throw new Error('Failed to fetch team');
            const data = await res.json();
            setTeam(data.data?.team || []);
            setTotalCount(data.data?.total_count || 0);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleAction(userId: string, action: string) {
        if (!confirm(`Are you sure you want to perform action: ${action}?`)) return;
        
        setActionLoading(userId);
        try {
            const res = await fetch(`/api/agency/team/${userId}/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Action failed');
            
            alert(data.message);
            fetchTeam();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(null);
        }
    }

    async function handleCreate(e: React.FormEvent) {
        e.preventDefault();
        if (createSubmitting) return;
        setCreateSubmitting(true);
        setCreateError('');
        setCreateSuccess('');
        setInviteUrl('');

        try {
            const res = await fetch('/api/agency/team/invites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    first_name: fName,
                    last_name: lName,
                    email,
                    invited_role: role,
                    reports_to_user_id: reportsTo || null
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to create invite');
            
            setCreateSuccess('Invite created successfully!');
            if (data.inviteUrl) {
                setInviteUrl(data.inviteUrl);
            }
            setFName(''); setLName(''); setEmail(''); setReportsTo('');
        } catch (err: any) {
            setCreateError(err.message);
        } finally {
            setCreateSubmitting(false);
        }
    }

    const handleExport = () => {
        exportToCsv('agency_team.csv', team);
    };

    return (
        <div className="w-full relative space-y-6" data-testid="agency-team-page">
            <EntityHeader 
                title="My Agency Team"
                subtitle="Manage your agency roster, view team members, and handle basic account actions."
                actions={
                    <button 
                        onClick={() => setShowCreate(!showCreate)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-brand-navy/90 transition-colors"
                    >
                        {showCreate ? 'Cancel' : <><Plus className="mr-1.5 h-4 w-4" /> New Member</>}
                    </button>
                }
            />

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed overflow-hidden p-8" data-testid="new-member-form">
                    <h3 className="text-lg font-medium text-slate-800 mb-6">Invite New Team Member</h3>
                    {createError && <div className="mb-4 p-3 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm" data-testid="create-error">{createError}</div>}
                    {createSuccess && (
                        <div className="mb-4 p-4 bg-emerald-50 text-emerald-700 rounded-md border border-emerald-100 text-sm" data-testid="create-success">
                            {createSuccess}
                            {inviteUrl && (
                                <div className="mt-2 text-xs break-all">
                                    <strong>Invite Link:</strong> <a href={inviteUrl} className="underline" data-testid="invite-url">{inviteUrl}</a>
                                </div>
                            )}
                        </div>
                    )}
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
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Role</label>
                            <select value={role} onChange={e => setRole(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                <option value="ORG_AGENT">Agent</option>
                                <option value="ORG_MANAGER">Manager</option>
                            </select>
                        </div>
                        {role === 'ORG_AGENT' && (
                            <div className="col-span-2">
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Reports To (Optional)</label>
                                <select value={reportsTo} onChange={e => setReportsTo(e.target.value)} className="w-full border rounded-lg p-2.5 text-[14px]">
                                    <option value="">-- Direct to Agency --</option>
                                    {team.filter(m => m.membership_role === 'ORG_MANAGER' || m.membership_role === 'ORG_OWNER').map(m => (
                                        <option key={m.user_id} value={m.user_id}>{m.first_name} {m.last_name} ({m.membership_role})</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        <div className="col-span-2 mt-2">
                            <button type="submit" disabled={createSubmitting} className="px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy disabled:opacity-50">
                                {createSubmitting ? 'Sending Invite...' : 'Send Invite'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-4 mt-6">
                <input 
                    type="text" 
                    placeholder="Search by name or email..." 
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                    className="w-full sm:w-1/3 px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-brand-navy"
                />
                <button 
                    onClick={handleExport}
                    className="w-full sm:w-auto px-4 py-2 text-sm font-medium bg-white border border-slate-200 text-slate-700 rounded-md shadow-sm hover:bg-slate-50 transition-colors"
                >
                    Export to CSV
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading team...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Agent Name</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Email</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Role</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Reports To</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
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
                                            {member.membership_role}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {member.manager_first_name ? `${member.manager_first_name} ${member.manager_last_name}` : 'N/A'}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${member.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-red-50 text-red-700 ring-red-600/20'}`}>
                                            {member.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right space-x-3">
                                        <button 
                                            onClick={() => handleAction(member.id, member.status === 'ACTIVE' ? 'DISABLE' : 'ENABLE')}
                                            disabled={actionLoading === member.id}
                                            className={`text-[12px] font-medium hover:underline ${member.status === 'ACTIVE' ? 'text-red-600' : 'text-emerald-600'}`}
                                        >
                                            {member.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                                        </button>
                                        <button 
                                            onClick={() => handleAction(member.id, 'RESET_PASSWORD')}
                                            disabled={actionLoading === member.id}
                                            className="text-[12px] font-medium text-brand-navy hover:underline"
                                        >
                                            Reset PW
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {team.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No team members found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {totalCount > limit && (
                <div className="flex items-center justify-between text-sm text-slate-500 mt-4">
                    <div>
                        Showing {page * limit + 1} to {Math.min((page + 1) * limit, totalCount)} of {totalCount} members
                    </div>
                    <div className="flex gap-2">
                        <button 
                            disabled={page === 0} 
                            onClick={() => setPage(page - 1)}
                            className="px-3 py-1 border rounded disabled:opacity-50 hover:bg-slate-50"
                        >
                            Previous
                        </button>
                        <button 
                            disabled={(page + 1) * limit >= totalCount} 
                            onClick={() => setPage(page + 1)}
                            className="px-3 py-1 border rounded disabled:opacity-50 hover:bg-slate-50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
