'use client';

import React, { useState, useEffect } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus } from 'lucide-react';

type UserRow = {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: string;
    last_login_at: string | null;
    membership_role?: string;
    org_type?: string;
    org_name?: string;
};

export default function AdminUsersPage() {
    const [users, setUsers] = useState<UserRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [viewTab, setViewTab] = useState<'PLATFORM' | 'AUDIT'>('PLATFORM');
    const [filter, setFilter] = useState<'ACTIVE' | 'DISABLED' | 'ALL'>('ACTIVE');

    // Form
    const [fName, setFName] = useState('');
    const [lName, setLName] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('OPS');
    const [pwd, setPwd] = useState('');
    const [createSubmitting, setCreateSubmitting] = useState(false);

    // Reset password modal
    const [resetUserId, setResetUserId] = useState<string | null>(null);
    const [resetUserName, setResetUserName] = useState('');
    const [resetNewPwd, setResetNewPwd] = useState('');
    const [resetSubmitting, setResetSubmitting] = useState(false);
    const [highlightId, setHighlightId] = useState<string | null>(null);

    useEffect(() => {
        fetchUsers();
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const hId = params.get('highlight');
            if (hId) {
                setHighlightId(hId);
                setTimeout(() => setHighlightId(null), 4000);
            }
        }
    }, []);

    async function fetchUsers() {
        try {
            const res = await fetch('/api/admin/users');
            if (!res.ok) throw new Error('Failed to fetch users');
            const data = await res.json();
            setUsers(data.users || []);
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
            const res = await fetch('/api/admin/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ first_name: fName, last_name: lName, email, role, password: pwd })
            });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Failed to create');
            }
            setShowCreate(false);
            setFName(''); setLName(''); setEmail(''); setPwd('');
            fetchUsers();
        } catch (err: any) {
            alert(err.message);
        } finally {
            setCreateSubmitting(false);
        }
    }

    async function toggleStatus(id: string, currentStatus: boolean) {
        if (!confirm(`Are you sure you want to ${currentStatus ? 'disable' : 'reactivate'} this user?`)) return;
        try {
            const res = await fetch(`/api/admin/users/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_active: !currentStatus })
            });
            if (!res.ok) throw new Error('Failed to update status');
            fetchUsers();
        } catch (err: any) {
            alert(err.message);
        }
    }

    function openResetModal(user: UserRow) {
        setResetUserId(user.id);
        setResetUserName(`${user.first_name} ${user.last_name}`);
        setResetNewPwd('');
        setResetSubmitting(false);
    }

    async function submitResetPassword(e: React.FormEvent) {
        e.preventDefault();
        if (!resetUserId || !resetNewPwd) return;
        setResetSubmitting(true);
        try {
            const res = await fetch(`/api/admin/users/${resetUserId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reset_password: resetNewPwd })
            });
            if (!res.ok) throw new Error('Failed to reset password');
            setResetUserId(null);
            setResetNewPwd('');
            alert('Password reset successfully. The user must re-authenticate with the new password.');
        } catch (err: any) {
            alert(err.message);
        } finally {
            setResetSubmitting(false);
        }
    }

    if (loading) return <div className="p-8 text-slate-400">Loading directory...</div>;

    return (
        <div className="w-full relative space-y-6" data-testid="admin-users-page">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                <p className="text-sm font-medium text-amber-800">
                    Create agencies, agency owners, managers, and agents from Agency Management. Use this page only to manage platform-level identities.
                </p>
            </div>
            <EntityHeader 
                title="User Management"
                subtitle="Manage global system users."
                actions={
                    <div className="flex space-x-3">
                        <a 
                            href="/admin/agencies"
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-slate-800 transition-colors"
                        >
                            Create Agency in Agency Management
                        </a>
                        <button 
                            onClick={() => setShowCreate(!showCreate)}
                            className="inline-flex items-center justify-center rounded-md bg-white border border-slate-200 px-4 py-2 text-[13px] font-medium text-slate-700 shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                            {showCreate ? 'Cancel Session' : <><Plus className="mr-1.5 h-4 w-4 text-slate-400" /> New Platform User</>}
                        </button>
                    </div>
                }
            />

            {/* Tabs & Filters */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-2">
                <div className="flex space-x-6">
                    <button 
                        onClick={() => setViewTab('PLATFORM')} 
                        className={`pb-2 text-sm font-medium border-b-2 transition-colors ${viewTab === 'PLATFORM' ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        Platform Identities
                    </button>
                    <button 
                        onClick={() => setViewTab('AUDIT')} 
                        className={`pb-2 text-sm font-medium border-b-2 transition-colors ${viewTab === 'AUDIT' ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        All Users Audit
                    </button>
                </div>
                <div className="flex items-center space-x-2">
                    <button onClick={() => setFilter('ACTIVE')} className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${filter === 'ACTIVE' ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100'}`}>Active</button>
                    <button onClick={() => setFilter('DISABLED')} className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${filter === 'DISABLED' ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100'}`}>Disabled</button>
                    <button onClick={() => setFilter('ALL')} className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${filter === 'ALL' ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100'}`}>All</button>
                </div>
            </div>

            {/* Reset Password Modal */}
            {resetUserId && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setResetUserId(null)}>
                    <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md mx-4 relative" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-900 mb-1">Reset Password</h3>
                        <p className="text-sm text-slate-500 mb-6">Set a new key for <span className="font-medium text-slate-700">{resetUserName}</span></p>
                        <form onSubmit={submitResetPassword}>
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">New Password</label>
                            <input
                                autoFocus
                                required
                                type="text"
                                value={resetNewPwd}
                                onChange={e => setResetNewPwd(e.target.value)}
                                placeholder="Enter secure key..."
                                className="w-full border border-slate-300 rounded-lg p-3 text-[13px] font-mono mb-6 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none transition-shadow"
                            />
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setResetUserId(null)}
                                    className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={resetSubmitting || !resetNewPwd}
                                    className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors"
                                >
                                    {resetSubmitting ? 'Updating...' : 'Confirm Reset'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-100 text-sm font-medium">{error}</div>}

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-brand-accent/20 border-dashed sys-tbl-shell overflow-hidden p-8 relative">
                    <h3 className="text-lg font-medium text-slate-800 mb-6">Provision Platform Identity</h3>
                    <form onSubmit={handleCreate} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-2xl">
                        <div>
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">First Name</label>
                            <input required value={fName} onChange={e => setFName(e.target.value)} className="w-full border border-slate-200 rounded-lg p-2.5 text-[14px] bg-slate-50/50 focus:bg-white focus:border-brand-navy outline-none transition-all" />
                        </div>
                        <div>
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Last Name</label>
                            <input required value={lName} onChange={e => setLName(e.target.value)} className="w-full border border-slate-200 rounded-lg p-2.5 text-[14px] bg-slate-50/50 focus:bg-white focus:border-brand-navy outline-none transition-all" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Email Directory</label>
                            <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full border border-slate-200 rounded-lg p-2.5 text-[14px] bg-slate-50/50 focus:bg-white focus:border-brand-navy outline-none transition-all" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Platform Role</label>
                            <select value={role} onChange={e => setRole(e.target.value)} className="w-full border border-slate-200 rounded-lg p-2.5 text-[14px] bg-slate-50/50 focus:bg-white focus:border-brand-navy outline-none transition-all">
                                <option value="OPS">OPS</option>
                                <option value="ADMIN">ADMIN</option>
                            </select>
                        </div>
                        <div className="col-span-2">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Initial Access Key</label>
                            <input required type="text" value={pwd} onChange={e => setPwd(e.target.value)} className="w-full border border-slate-200 rounded-lg p-2.5 text-[14px] font-mono bg-slate-50/50 focus:bg-white focus:border-brand-navy outline-none transition-all" placeholder="Set temporary payload..." />
                        </div>
                        <div className="col-span-2 mt-4">
                            <button type="submit" disabled={createSubmitting} className="w-full sm:w-auto px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm">
                                {createSubmitting ? 'Provisioning...' : 'Provision User Account'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-transparent rounded-2xl border border-slate-200 border-dashed sys-tbl-shell overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">User</th>
                                {viewTab === 'PLATFORM' && <th className="px-6 py-3.5 whitespace-nowrap">Role</th>}
                                {viewTab === 'AUDIT' && (
                                    <>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Platform Role</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Organization</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Membership Role</th>
                                    </>
                                )}
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                {viewTab === 'AUDIT' && (
                                    <>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Last Login</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Created At</th>
                                    </>
                                )}
                                {viewTab === 'PLATFORM' && <th className="px-6 py-3.5 whitespace-nowrap text-right">Controls</th>}
                            </tr>
                        </thead>
                        <tbody className="bg-transparent divide-y divide-slate-50">
                            {users.filter(u => {
                                if (viewTab === 'PLATFORM') {
                                    if (u.role !== 'ADMIN' && u.role !== 'OPS') return false;
                                }
                                return filter === 'ALL' ? true : filter === 'ACTIVE' ? u.is_active : !u.is_active;
                            }).map(u => {
                                const isHighlighted = highlightId === u.id;
                                
                                let mappedRole = u.role;
                                if (viewTab === 'AUDIT') {
                                    if (u.role === 'ADMIN') mappedRole = 'Platform Admin';
                                    else if (u.role === 'OPS') mappedRole = 'Platform Ops';
                                    else mappedRole = u.role;
                                }

                                return (
                                <tr key={u.id} className={`${isHighlighted ? 'bg-amber-50/60 shadow-inner border-l-2 border-amber-400' : 'hover:bg-slate-50/50'} transition-all duration-700`}>
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-[14px] text-slate-800 tracking-tight">{u.first_name} {u.last_name}</div>
                                        <div className="text-[13px] font-normal text-slate-500 mt-0.5">{u.email}</div>
                                    </td>
                                    {viewTab === 'PLATFORM' && (
                                        <td className="px-6 py-4">
                                            <span className="inline-flex px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-50 text-slate-600 border border-slate-200">{mappedRole}</span>
                                        </td>
                                    )}
                                    {viewTab === 'AUDIT' && (
                                        <>
                                            <td className="px-6 py-4">
                                                <span className="inline-flex px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-50 text-slate-600 border border-slate-200">{mappedRole}</span>
                                            </td>
                                            <td className="px-6 py-4 text-slate-700 text-[13px]">
                                                {u.org_name || '--'}
                                            </td>
                                            <td className="px-6 py-4">
                                                {u.membership_role ? (
                                                    <span className="inline-flex px-2.5 py-1 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200/60">{u.membership_role}</span>
                                                ) : '--'}
                                            </td>
                                        </>
                                    )}
                                    <td className="px-6 py-4">
                                        {u.is_active ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                                                Active
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-50 text-slate-500 border border-slate-200/60">
                                                Disabled
                                            </span>
                                        )}
                                    </td>
                                    {viewTab === 'AUDIT' && (
                                        <>
                                            <td className="px-6 py-4 text-[13px] text-slate-500">
                                                {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString() : 'Never'}
                                            </td>
                                            <td className="px-6 py-4 text-[13px] text-slate-500">
                                                {new Date(u.created_at).toLocaleDateString()}
                                            </td>
                                        </>
                                    )}
                                    {viewTab === 'PLATFORM' && (
                                        <td className="px-6 py-4 text-right space-x-2">
                                            <button onClick={() => openResetModal(u)} className="text-[12px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 px-3 py-1.5 rounded-md shadow-sm transition-colors">Reset Pwd</button>
                                            <button 
                                                onClick={() => toggleStatus(u.id, u.is_active)} 
                                                className={`text-[12px] font-medium px-3 py-1.5 rounded-md shadow-sm transition-colors border ${u.is_active ? 'text-red-600 hover:text-red-700 bg-white hover:bg-red-50 border-red-200' : 'text-slate-600 hover:text-slate-700 bg-white hover:bg-slate-50 border-slate-200'}`}
                                            >
                                                {u.is_active ? 'Disable' : 'Reactivate'}
                                            </button>
                                        </td>
                                    )}
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
