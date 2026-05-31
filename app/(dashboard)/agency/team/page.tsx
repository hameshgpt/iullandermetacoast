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
    
    const [reactivateModal, setReactivateModal] = useState<{ open: boolean, email: string, role: string, reportsTo: string } | null>(null);
    const [changeRoleModal, setChangeRoleModal] = useState<{ open: boolean, userId: string, userName: string, currentRole: string, newRole: string, reassignManagerId: string, reportsTo: string } | null>(null);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreateSubmitting(true);
        setCreateError('');
        try {
            const res = await fetch('/api/agency/team/invites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ first_name: fName, last_name: lName, email, role, reports_to_user_id: reportsTo })
            });
            const data = await res.json();
            if (!res.ok) {
                if (data.error?.code === 'USER_DISABLED_EXISTS') {
                    setReactivateModal({ open: true, email, role, reportsTo });
                    return;
                }
                throw new Error(data.error?.message || 'Failed to create invite');
            }
            setCreateSuccess(`Invitation created for ${fName} ${lName}`);
            if (data.inviteUrl) setInviteUrl(data.inviteUrl);
            setFName(''); setLName(''); setEmail('');
            fetchTeam();
        } catch (err: any) {
            setCreateError(err.message);
        } finally {
            setCreateSubmitting(false);
        }
    };

    const handleReactivate = async () => {
        if (!reactivateModal) return;
        setCreateSubmitting(true);
        setCreateError('');
        try {
            const res = await fetch('/api/agency/team/users/reactivate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: reactivateModal.email,
                    membership_role: reactivateModal.role,
                    reports_to_user_id: reactivateModal.role === 'ORG_AGENT' ? (reactivateModal.reportsTo || null) : null
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error?.message || 'Failed to reactivate user');
            
            setCreateSuccess('User reactivated successfully!');
            setFName(''); setLName(''); setEmail(''); setReportsTo('');
            fetchTeam();
            setShowCreate(false);
            setReactivateModal(null);
        } catch (err: any) {
            setCreateError(err.message);
            setReactivateModal(null);
        } finally {
            setCreateSubmitting(false);
        }
    };

    const handleChangeRole = async () => {
        if (!changeRoleModal) return;
        setActionLoading(changeRoleModal.userId);
        try {
            const res = await fetch(`/api/agency/team/users/${changeRoleModal.userId}/role`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    new_membership_role: changeRoleModal.newRole,
                    reports_to_user_id: changeRoleModal.newRole === 'ORG_AGENT' ? (changeRoleModal.reportsTo || null) : null,
                    reassignment_user_id: changeRoleModal.reassignManagerId || null
                })
            });
            const data = await res.json();
            if (!res.ok) {
                if (data.error?.code === 'REQUIRES_REASSIGNMENT') {
                    throw new Error(data.error.message);
                }
                throw new Error(data.error?.message || 'Failed to change role');
            }
            alert('Role changed successfully!');
            setChangeRoleModal(null);
            fetchTeam();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(null);
        }
    };

    const handleExport = () => {
        if (!team.length) return;
        const csvData = team.map((member: any) => ({
            "First Name": member.first_name,
            "Last Name": member.last_name,
            "Email": member.email,
            "Status": member.status,
            "Role": member.membership_role,
            "Manager": member.manager_first_name ? `${member.manager_first_name} ${member.manager_last_name}` : "None",
            "Joined At": new Date(member.joined_at).toLocaleDateString()
        }));
        exportToCsv("agency_team_export.csv", csvData);
    };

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

    const [lifecycleModal, setLifecycleModal] = useState<{ open: boolean; action: string; userId: string; userName: string; } | null>(null);
    const [reassignManagerId, setReassignManagerId] = useState('');

    const handleActionSelect = async (userId: string, userName: string, action: string) => {
        if (!action) return;

        if (action === 'REASSIGN_DIRECT_REPORTS' || action === 'DISABLE' || action === 'REMOVE_FROM_AGENCY') {
            setLifecycleModal({ open: true, action, userId, userName });
            return;
        }

        if (action === 'CHANGE_ROLE') {
            const member = team.find(m => m.id === userId);
            setChangeRoleModal({ 
                open: true, 
                userId, 
                userName, 
                currentRole: member?.membership_role || '', 
                newRole: member?.membership_role === 'ORG_MANAGER' ? 'ORG_AGENT' : 'ORG_MANAGER',
                reassignManagerId: '',
                reportsTo: ''
            });
            return;
        }

        if (!confirm(`Are you sure you want to execute action: ${action} on ${userName}?`)) return;
        executeAction(userId, action);
    };

    const executeAction = async (userId: string, action: string, newManagerId?: string) => {
        setActionLoading(userId);
        try {
            const res = await fetch(`/api/agency/team/${userId}/action`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, new_manager_id: newManagerId })
            });
            const data = await res.json();
            if (!res.ok) {
                if (data.error?.code === 'REQUIRES_REASSIGNMENT') {
                    setLifecycleModal({ open: true, action, userId, userName: 'User' });
                    throw new Error(data.error.message);
                }
                throw new Error(data.error?.message || 'Action failed');
            }
            alert(`Success: ${action}`);
            setLifecycleModal(null);
            fetchTeam();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActionLoading(null);
        }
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

            {reactivateModal?.open && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setReactivateModal(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl p-8 w-full max-w-md mx-4 relative border border-slate-800" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-100 mb-1">Reactivate User?</h3>
                        <p className="text-sm text-slate-400 mb-6">A disabled user with the email <span className="font-bold text-slate-200">{reactivateModal.email}</span> already exists in the system. Would you like to reactivate them and add them to your Agency?</p>
                        
                        <div className="flex gap-3">
                            <button onClick={() => setReactivateModal(null)} className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 transition-colors">Cancel</button>
                            <button onClick={handleReactivate} disabled={createSubmitting} className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors">
                                {createSubmitting ? 'Processing...' : 'Reactivate User'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {changeRoleModal?.open && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setChangeRoleModal(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl p-8 w-full max-w-md mx-4 relative border border-slate-800" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-100 mb-1">Change Agency Role</h3>
                        <p className="text-sm text-slate-400 mb-6">You are changing the role for <span className="font-bold text-slate-200">{changeRoleModal.userName}</span>.</p>
                        
                        <div className="mb-4">
                            <label className="block text-[12px] font-medium text-slate-400 mb-1.5">New Role</label>
                            <select 
                                value={changeRoleModal.newRole} 
                                onChange={e => setChangeRoleModal({...changeRoleModal, newRole: e.target.value})}
                                className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[13px] text-slate-200 focus:border-brand-navy outline-none"
                            >
                                <option value="ORG_MANAGER">Manager</option>
                                <option value="ORG_AGENT">Agent</option>
                                <option value="ORG_ADMIN">Admin</option>
                            </select>
                        </div>

                        {changeRoleModal.newRole === 'ORG_AGENT' && (
                            <div className="mb-4">
                                <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Reports To (New Manager)</label>
                                <select 
                                    value={changeRoleModal.reportsTo} 
                                    onChange={e => setChangeRoleModal({...changeRoleModal, reportsTo: e.target.value})}
                                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[13px] text-slate-200 focus:border-brand-navy outline-none"
                                >
                                    <option value="">-- Direct to Agency --</option>
                                    {team.filter(m => (m.membership_role === 'ORG_MANAGER' || m.membership_role === 'ORG_OWNER') && m.id !== changeRoleModal.userId).map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {changeRoleModal.currentRole === 'ORG_MANAGER' && changeRoleModal.newRole === 'ORG_AGENT' && (
                            <div className="mb-6">
                                <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Reassign Direct Reports To (Required if they have reports)</label>
                                <select 
                                    value={changeRoleModal.reassignManagerId} 
                                    onChange={e => setChangeRoleModal({...changeRoleModal, reassignManagerId: e.target.value})}
                                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[13px] text-slate-200 focus:border-brand-navy outline-none"
                                >
                                    <option value="">-- None / Select Replacement Manager --</option>
                                    {team.filter(m => (m.membership_role === 'ORG_MANAGER' || m.membership_role === 'ORG_OWNER') && m.id !== changeRoleModal.userId).map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        
                        <div className="flex gap-3 mt-6">
                            <button onClick={() => setChangeRoleModal(null)} className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 transition-colors">Cancel</button>
                            <button onClick={handleChangeRole} disabled={actionLoading === changeRoleModal.userId} className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors">
                                {actionLoading === changeRoleModal.userId ? 'Processing...' : 'Confirm Role Change'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {lifecycleModal?.open && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setLifecycleModal(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl p-8 w-full max-w-md mx-4 relative border border-slate-800" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-100 mb-1">Confirm Lifecycle Action</h3>
                        <p className="text-sm text-slate-400 mb-6">You are performing <span className="font-bold text-slate-200">{lifecycleModal.action}</span> on <span className="font-medium text-slate-300">{lifecycleModal.userName}</span>.</p>
                        
                        {(lifecycleModal.action === 'REASSIGN_DIRECT_REPORTS' || lifecycleModal.action === 'DISABLE' || lifecycleModal.action === 'REMOVE_FROM_AGENCY') && (
                            <div className="mb-6">
                                <label className="block text-[12px] font-medium text-slate-400 tracking-wide mb-1.5">Reassign Direct Reports To (Optional unless required)</label>
                                <select 
                                    value={reassignManagerId} 
                                    onChange={e => setReassignManagerId(e.target.value)}
                                    className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[13px] text-slate-200 focus:border-brand-navy outline-none"
                                >
                                    <option value="">-- None / Do Not Reassign --</option>
                                    {team.filter(m => (m.membership_role === 'ORG_MANAGER' || m.membership_role === 'ORG_OWNER') && m.id !== lifecycleModal.userId).map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setLifecycleModal(null)}
                                className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => executeAction(lifecycleModal.userId, lifecycleModal.action, reassignManagerId)}
                                disabled={actionLoading === lifecycleModal.userId}
                                className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors"
                            >
                                {actionLoading === lifecycleModal.userId ? 'Processing...' : 'Confirm Action'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed overflow-hidden p-8" data-testid="new-member-form">
                    <h3 className="text-lg font-medium text-slate-200 mb-6">Invite New Team Member</h3>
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
                            <label className="block text-[12px] font-medium text-slate-400 mb-1.5">First Name</label>
                            <input required value={fName} onChange={e => setFName(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[14px] text-slate-200 placeholder-slate-500" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Last Name</label>
                            <input required value={lName} onChange={e => setLName(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[14px] text-slate-200 placeholder-slate-500" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Email</label>
                            <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[14px] text-slate-200 placeholder-slate-500" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Role</label>
                            <select value={role} onChange={e => setRole(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[14px] text-slate-200">
                                <option value="ORG_AGENT">Agent</option>
                                <option value="ORG_MANAGER">Manager</option>
                            </select>
                        </div>
                        {role === 'ORG_AGENT' && (
                            <div className="col-span-2">
                                <label className="block text-[12px] font-medium text-slate-400 mb-1.5">Reports To (Optional)</label>
                                <select value={reportsTo} onChange={e => setReportsTo(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg p-2.5 text-[14px] text-slate-200">
                                    <option value="">-- Direct to Agency --</option>
                                    {team.filter(m => m.membership_role === 'ORG_MANAGER' || m.membership_role === 'ORG_OWNER').map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name} ({m.membership_role})</option>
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
                    className="w-full sm:w-1/3 px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-md text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-brand-navy"
                />
                <button 
                    onClick={handleExport}
                    className="w-full sm:w-auto px-4 py-2 text-sm font-medium bg-slate-900 border border-slate-800 text-slate-300 rounded-md shadow-xl hover:bg-slate-800 transition-colors"
                >
                    Export to CSV
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm">{error}</div>}

            <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-500 text-center">Loading team...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-500 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Agent Name</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Email</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Role</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Reports To</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {team.map(member => (
                                <tr key={member.id} className="hover:bg-slate-800/40">
                                    <td className="px-6 py-4 font-medium text-slate-200">
                                        {member.first_name} {member.last_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-400">{member.email}</td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center rounded-md bg-brand-neutral/10 px-2 py-1 text-xs font-medium text-slate-300 ring-1 ring-inset ring-slate-500/10">
                                            {member.membership_role}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-400">
                                        {member.manager_first_name ? `${member.manager_first_name} ${member.manager_last_name}` : 'N/A'}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${member.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : 'bg-red-50 text-red-700 ring-red-600/20'}`}>
                                            {member.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <select 
                                            className="bg-slate-800 border border-slate-700 rounded text-[12px] font-medium text-slate-300 px-2 py-1 focus:outline-none focus:border-brand-navy"
                                            onChange={(e) => {
                                                handleActionSelect(member.id, `${member.first_name} ${member.last_name}`, e.target.value);
                                                e.target.value = '';
                                            }}
                                            disabled={actionLoading === member.id}
                                        >
                                            <option value="">Actions...</option>
                                            {member.status === 'ACTIVE' ? (
                                                <option value="DISABLE">Disable User</option>
                                            ) : (
                                                <option value="ENABLE">Enable User</option>
                                            )}
                                            <option value="CHANGE_ROLE">Change Role</option>
                                            <option value="RESET_PASSWORD">Reset PW</option>
                                            <option value="REVOKE_SESSIONS">Revoke Sessions</option>
                                            {member.membership_role === 'ORG_MANAGER' && (
                                                <option value="REASSIGN_DIRECT_REPORTS">Reassign Direct Reports</option>
                                            )}
                                            <option value="REMOVE_FROM_AGENCY">Remove From Agency</option>
                                        </select>
                                    </td>
                                </tr>
                            ))}
                            {team.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">No team members found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {totalCount > limit && (
                <div className="flex items-center justify-between text-sm text-slate-400 mt-4">
                    <div>
                        Showing {page * limit + 1} to {Math.min((page + 1) * limit, totalCount)} of {totalCount} members
                    </div>
                    <div className="flex gap-2">
                        <button 
                            disabled={page === 0} 
                            onClick={() => setPage(page - 1)}
                            className="px-3 py-1 border border-slate-700 rounded disabled:opacity-50 hover:bg-slate-800 text-slate-300"
                        >
                            Previous
                        </button>
                        <button 
                            disabled={(page + 1) * limit >= totalCount} 
                            onClick={() => setPage(page + 1)}
                            className="px-3 py-1 border border-slate-700 rounded disabled:opacity-50 hover:bg-slate-800 text-slate-300"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
