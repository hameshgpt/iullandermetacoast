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
    
    const [reactivateModal, setReactivateModal] = useState<{ open: boolean, email: string, role: string, reportsTo: string } | null>(null);
    const [changeRoleModal, setChangeRoleModal] = useState<{ open: boolean, userId: string, userName: string, currentRole: string, newRole: string, reassignManagerId: string, reportsTo: string } | null>(null);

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
            if (!res.ok) {
                if (data.error?.code === 'USER_DISABLED_EXISTS') {
                    setReactivateModal({ open: true, email, role, reportsTo });
                    return;
                }
                throw new Error(data.error?.message || 'Failed to create internal user');
            }
            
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

    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [lifecycleModal, setLifecycleModal] = useState<{ open: boolean; action: string; userId: string; userName: string; } | null>(null);
    const [reassignManagerId, setReassignManagerId] = useState('');

    const handleReactivate = async () => {
        if (!reactivateModal) return;
        setCreateSubmitting(true);
        setCreateError('');
        try {
            const res = await fetch('/api/admin/internal-team/users/reactivate', {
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
            const res = await fetch(`/api/admin/internal-team/users/${changeRoleModal.userId}/role`, {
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

    const handleActionSelect = async (userId: string, userName: string, action: string) => {
        if (!action) return;
        if (action === 'MANAGE_COMP') {
            window.location.href = `/admin/internal-team/comp?userId=${userId}`;
            return;
        }

        if (action === 'REASSIGN_DIRECT_REPORTS' || action === 'DISABLE_USER' || action === 'REMOVE_FROM_HQ') {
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
            const res = await fetch(`/api/admin/internal-team/users/${userId}/action`, {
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
        <div className="w-full relative space-y-6" data-testid="internal-team-page">
            <EntityHeader 
                title="Meta Coast HQ Internal Team"
                subtitle="Manage direct internal managers and agents."
                actions={
                    <button 
                        onClick={() => setShowCreate(!showCreate)}
                        className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-xl hover:bg-brand-navy/90 transition-colors"
                    >
                        {showCreate ? 'Cancel' : <><Plus className="mr-1.5 h-4 w-4" /> Add Internal User</>}
                    </button>
                }
            />

            {reactivateModal?.open && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setReactivateModal(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl p-8 w-full max-w-md mx-4 relative" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-100 mb-1">Reactivate User?</h3>
                        <p className="text-sm text-slate-500 mb-6">A disabled user with the email <span className="font-bold text-slate-200">{reactivateModal.email}</span> already exists in the system. Would you like to reactivate them and add them to Meta Coast HQ?</p>
                        
                        <div className="flex gap-3">
                            <button onClick={() => setReactivateModal(null)} className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors">Cancel</button>
                            <button onClick={handleReactivate} disabled={createSubmitting} className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800/40 disabled:opacity-50 transition-colors">
                                {createSubmitting ? 'Processing...' : 'Reactivate User'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {changeRoleModal?.open && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setChangeRoleModal(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl p-8 w-full max-w-md mx-4 relative" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-100 mb-1">Change Internal Role</h3>
                        <p className="text-sm text-slate-500 mb-6">You are changing the role for <span className="font-bold text-slate-200">{changeRoleModal.userName}</span>.</p>
                        
                        <div className="mb-4">
                            <label className="block text-[12px] font-medium text-slate-500 mb-1.5">New Role</label>
                            <select 
                                value={changeRoleModal.newRole} 
                                onChange={e => setChangeRoleModal({...changeRoleModal, newRole: e.target.value})}
                                className="w-full border border-slate-700 rounded-lg p-2.5 text-[13px] focus:border-brand-navy outline-none"
                            >
                                <option value="ORG_MANAGER">Internal Manager</option>
                                <option value="ORG_AGENT">Internal Agent</option>
                            </select>
                        </div>

                        {changeRoleModal.newRole === 'ORG_AGENT' && (
                            <div className="mb-4">
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Reports To (New Manager)</label>
                                <select 
                                    value={changeRoleModal.reportsTo} 
                                    onChange={e => setChangeRoleModal({...changeRoleModal, reportsTo: e.target.value})}
                                    className="w-full border border-slate-700 rounded-lg p-2.5 text-[13px] focus:border-brand-navy outline-none"
                                >
                                    <option value="">-- Select Internal Manager --</option>
                                    {team.filter(m => m.membership_role === 'ORG_MANAGER' && m.id !== changeRoleModal.userId).map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {changeRoleModal.currentRole === 'ORG_MANAGER' && changeRoleModal.newRole === 'ORG_AGENT' && (
                            <div className="mb-6">
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Reassign Direct Reports To (Required if they have reports)</label>
                                <select 
                                    value={changeRoleModal.reassignManagerId} 
                                    onChange={e => setChangeRoleModal({...changeRoleModal, reassignManagerId: e.target.value})}
                                    className="w-full border border-slate-700 rounded-lg p-2.5 text-[13px] focus:border-brand-navy outline-none"
                                >
                                    <option value="">-- None / Select Replacement Manager --</option>
                                    {team.filter(m => m.membership_role === 'ORG_MANAGER' && m.id !== changeRoleModal.userId).map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        
                        <div className="flex gap-3 mt-6">
                            <button onClick={() => setChangeRoleModal(null)} className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors">Cancel</button>
                            <button onClick={handleChangeRole} disabled={actionLoading === changeRoleModal.userId} className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800/40 disabled:opacity-50 transition-colors">
                                {actionLoading === changeRoleModal.userId ? 'Processing...' : 'Confirm Role Change'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {lifecycleModal?.open && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setLifecycleModal(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl p-8 w-full max-w-md mx-4 relative" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-100 mb-1">Confirm Lifecycle Action</h3>
                        <p className="text-sm text-slate-500 mb-6">You are performing <span className="font-bold text-slate-200">{lifecycleModal.action}</span> on <span className="font-medium text-slate-300">{lifecycleModal.userName}</span>.</p>
                        
                        {(lifecycleModal.action === 'REASSIGN_DIRECT_REPORTS' || lifecycleModal.action === 'DISABLE_USER' || lifecycleModal.action === 'REMOVE_FROM_HQ') && (
                            <div className="mb-6">
                                <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Reassign Direct Reports To (Optional unless required)</label>
                                <select 
                                    value={reassignManagerId} 
                                    onChange={e => setReassignManagerId(e.target.value)}
                                    className="w-full border border-slate-700 rounded-lg p-2.5 text-[13px] focus:border-brand-navy outline-none"
                                >
                                    <option value="">-- None / Do Not Reassign --</option>
                                    {team.filter(m => m.membership_role === 'ORG_MANAGER' && m.id !== lifecycleModal.userId).map(m => (
                                        <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setLifecycleModal(null)}
                                className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => executeAction(lifecycleModal.userId, lifecycleModal.action, reassignManagerId)}
                                disabled={actionLoading === lifecycleModal.userId}
                                className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800/40 disabled:opacity-50 transition-colors"
                                data-testid="lifecycle-modal-confirm"
                            >
                                {actionLoading === lifecycleModal.userId ? 'Processing...' : 'Confirm Action'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed overflow-hidden p-8" data-testid="new-internal-form">
                    <h3 className="text-lg font-medium text-slate-200 mb-6">Add Internal User</h3>
                    {createError && <div className="mb-4 p-3 bg-rose-900/30 text-rose-400 rounded-md border border-rose-800/50 text-sm">{createError}</div>}
                    {createSuccess && <div className="mb-4 p-4 bg-emerald-900/30 text-emerald-400 rounded-md border border-emerald-800/50 text-sm">{createSuccess}</div>}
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

            {error && <div className="p-4 bg-rose-900/30 text-rose-400 rounded-md border border-rose-800/50 text-sm">{error}</div>}

            <div className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-slate-400 text-center">Loading team...</div>
                ) : (
                    <table className="w-full text-sm text-left align-middle border-collapse" data-testid="internal-team-table">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">Internal Member</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Email</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Role</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Login Status</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Org</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Reports To</th>
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                            {team.map(member => (
                                <tr key={member.id} className="hover:bg-slate-800/40/50" data-testid={`row-${member.id}`}>
                                    <td className="px-6 py-4 font-medium text-slate-200">
                                        {member.first_name} {member.last_name}
                                    </td>
                                    <td className="px-6 py-4 text-slate-500">{member.email}</td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center rounded-md bg-brand-neutral/10 px-2 py-1 text-xs font-medium text-slate-300 ring-1 ring-inset ring-slate-500/10">
                                            {member.role === 'ADMIN' ? 'Master Admin' : member.membership_role === 'ORG_MANAGER' ? 'Internal Manager' : 'Internal Agent'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${
                                            member.login_status === 'ACTIVE' ? 'bg-emerald-900/30 text-emerald-400 ring-emerald-600/20' :
                                            member.login_status === 'INVITE_PENDING' ? 'bg-amber-900/30 text-amber-300 ring-amber-600/20' :
                                            'bg-slate-800 text-slate-500 ring-slate-500/10'
                                        }`}>
                                            {member.login_status || 'NO_LOGIN'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-slate-500 text-[13px]">{member.org_name || 'N/A'}</td>
                                    <td className="px-6 py-4 text-slate-500">
                                        {member.manager_first_name ? `${member.manager_first_name} ${member.manager_last_name}` : 'N/A'}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        {member.role !== 'ADMIN' && member.role !== 'OPS' ? (
                                            <select 
                                                className="bg-transparent border border-slate-800 rounded text-[12px] font-medium text-slate-300 px-2 py-1 focus:outline-none focus:border-brand-navy"
                                                onChange={(e) => {
                                                    handleActionSelect(member.id, `${member.first_name} ${member.last_name}`, e.target.value);
                                                    e.target.value = '';
                                                }}
                                                disabled={actionLoading === member.id}
                                            >
                                                <option value="">Actions...</option>
                                                <option value="MANAGE_COMP">Manage Comp</option>
                                                <option value="CHANGE_ROLE">Change Internal Role</option>
                                                <option value="RESET_PASSWORD">Reset Password</option>
                                                <option value="REVOKE_SESSIONS">Revoke Sessions</option>
                                                {member.membership_role === 'ORG_MANAGER' && (
                                                    <option value="REASSIGN_DIRECT_REPORTS">Reassign Direct Reports</option>
                                                )}
                                                <option value="REMOVE_FROM_HQ">Remove From HQ</option>
                                                <option value="DISABLE_USER">Disable User</option>
                                            </select>
                                        ) : (
                                            <span className="text-[12px] text-slate-400">Protected</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {team.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-6 py-8 text-center text-slate-400">No internal team members found.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}

