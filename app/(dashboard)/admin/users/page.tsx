'use client';

import React, { useState, useEffect } from 'react';

type UserRow = {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    is_active: boolean;
    created_at: string;
    last_login_at: string | null;
};

export default function AdminUsersPage() {
    const [users, setUsers] = useState<UserRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);

    // Form
    const [fName, setFName] = useState('');
    const [lName, setLName] = useState('');
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('AGENT');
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

    if (loading) return <div className="p-8 text-gray-400">Loading...</div>;

    return (
        <div className="p-8 max-w-6xl mx-auto" data-testid="admin-users-page">
            {/* Reset Password Modal */}
            {resetUserId && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" onClick={() => setResetUserId(null)}>
                    <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-md mx-4 relative" onClick={e => e.stopPropagation()}>
                        <div className="absolute top-0 left-0 w-full h-1 bg-blue-500 rounded-t-xl"></div>
                        <h3 className="text-lg font-bold text-slate-900 mb-1">Reset Password</h3>
                        <p className="text-sm text-slate-500 mb-5">Set a new password for <strong>{resetUserName}</strong></p>
                        <form onSubmit={submitResetPassword}>
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">New Password</label>
                            <input
                                autoFocus
                                required
                                type="text"
                                value={resetNewPwd}
                                onChange={e => setResetNewPwd(e.target.value)}
                                placeholder="Enter new password"
                                className="w-full border border-slate-300 rounded-md p-2.5 text-sm font-mono mb-4 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                            />
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setResetUserId(null)}
                                    className="flex-1 py-2.5 rounded-md text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={resetSubmitting || !resetNewPwd}
                                    className="flex-1 py-2.5 rounded-md text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors"
                                >
                                    {resetSubmitting ? 'Resetting...' : 'Reset Password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className="mb-8 flex items-baseline justify-between">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-brand-navy">Users</h1>
                </div>
                <button className="bg-slate-900 text-white px-4 py-2 rounded font-bold text-[11px] uppercase tracking-widest hover:bg-slate-800 transition-colors transform duration-200 hover:shadow-md active:scale-[0.98]" onClick={() => setShowCreate(!showCreate)}>
                    {showCreate ? 'Cancel' : '+ New User'}
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-600 rounded-md mb-6 font-semibold">{error}</div>}

            {showCreate && (
                <div className="p-6 mb-8 border border-slate-200 bg-white rounded-xl shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                    <h3 className="text-lg font-bold text-slate-800 mb-4">Add New User</h3>
                    <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4 max-w-2xl">
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">First Name</label>
                            <input required value={fName} onChange={e => setFName(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Last Name</label>
                            <input required value={lName} onChange={e => setLName(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Email</label>
                            <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Role</label>
                            <select value={role} onChange={e => setRole(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm bg-white">
                                <option value="AGENT">AGENT</option>
                                <option value="RECRUITER">RECRUITER</option>
                                <option value="MANAGER">MANAGER</option>
                                <option value="OPS">OPS</option>
                                <option value="ADMIN">ADMIN</option>
                            </select>
                        </div>
                        <div className="col-span-2">
                            <label className="block text-xs font-semibold text-slate-500 mb-1 uppercase tracking-wider">Initial Password</label>
                            <input required type="text" value={pwd} onChange={e => setPwd(e.target.value)} className="w-full border border-slate-300 rounded-md p-2 text-sm font-mono" placeholder="Set a strong temporary password" />
                        </div>
                        <div className="col-span-2 mt-2">
                            <button type="submit" disabled={createSubmitting} className="w-full py-2.5 rounded text-white font-bold text-[12px] uppercase tracking-widest bg-slate-900 hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm">
                                {createSubmitting ? 'Provisioning...' : 'Execute Provisioning'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                        <tr>
                            <th className="px-6 py-4">User</th>
                            <th className="px-6 py-4">Role</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4 text-right">Controls</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {users.map(u => {
                            const isHighlighted = highlightId === u.id;
                            return (
                            <tr key={u.id} className={`${isHighlighted ? 'bg-amber-50/60 shadow-inner border-l-4 border-amber-400' : 'hover:bg-slate-50/50'} transition-all duration-700`}>
                                <td className="px-6 py-4">
                                    <div className="font-bold text-slate-900">{u.first_name} {u.last_name}</div>
                                    <div className="text-xs text-slate-500 font-medium">{u.email}</div>
                                </td>
                                <td className="px-6 py-4">
                                    <span className="inline-flex px-2 py-1 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">{u.role}</span>
                                </td>
                                <td className="px-6 py-4">
                                    {u.is_active ? (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                            <div className="w-1.5 h-1.5 rounded-full bg-teal-500"></div> Active
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                                            <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div> Disabled
                                        </span>
                                    )}
                                </td>
                                <td className="px-6 py-4 text-right space-x-2">
                                    <button onClick={() => openResetModal(u)} className="text-[10px] font-bold uppercase tracking-widest text-slate-600 hover:text-brand-navy bg-white border border-slate-200 hover:border-brand-navy/30 px-3 py-1.5 rounded shadow-sm transition-colors">Reset Pwd</button>
                                    <button 
                                        onClick={() => toggleStatus(u.id, u.is_active)} 
                                        className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded shadow-sm transition-colors border ${u.is_active ? 'text-red-700 hover:text-red-800 bg-red-50 hover:bg-red-100 border-red-200' : 'text-teal-700 hover:text-teal-800 bg-teal-50 hover:bg-teal-100 border-teal-200'}`}
                                    >
                                        {u.is_active ? 'Disable' : 'Reactivate'}
                                    </button>
                                </td>
                            </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
