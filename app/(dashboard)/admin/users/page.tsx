'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import { Plus, Search, Mail, Send, Copy, RotateCw, UserCheck, Shield, AlertTriangle, Check, X, ChevronDown, ExternalLink, Users } from 'lucide-react';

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
    login_status?: string;
    invited_at?: string;
};

type IdentityMatch = {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    status: string;
    login_status: string;
    role: string;
    org_membership_role?: string;
    org_name?: string;
    reports_to_name?: string;
    match_type: string;
    match_confidence: string;
    active_policies: number;
    active_ap: number;
    aliases: string[];
};

export default function AdminUsersPage() {
    const [users, setUsers] = useState<UserRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [viewTab, setViewTab] = useState<'PLATFORM' | 'AGENTS' | 'AUDIT'>('PLATFORM');
    const [filter, setFilter] = useState<'ACTIVE' | 'DISABLED' | 'ALL' | 'NO_LOGIN' | 'INVITE_PENDING'>('ALL');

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

    // Identity match
    const [identityMatches, setIdentityMatches] = useState<IdentityMatch[]>([]);
    const [matchLoading, setMatchLoading] = useState(false);
    const [matchChecked, setMatchChecked] = useState(false);

    // Activate modal
    const [activateUser, setActivateUser] = useState<UserRow | null>(null);
    const [activateEmail, setActivateEmail] = useState('');
    const [activateAction, setActivateAction] = useState<'ADD_EMAIL_ONLY' | 'SEND_INVITE'>('SEND_INVITE');
    const [activateSubmitting, setActivateSubmitting] = useState(false);
    const [activateResult, setActivateResult] = useState<any>(null);
    const [copiedLink, setCopiedLink] = useState(false);

    // Success toast
    const [toast, setToast] = useState<string | null>(null);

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

    // Identity match check
    const checkIdentityMatch = useCallback(async () => {
        if (!fName.trim() || !lName.trim()) return;
        setMatchLoading(true);
        setMatchChecked(true);
        try {
            const res = await fetch('/api/admin/users/match-identity', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ first_name: fName.trim(), last_name: lName.trim(), email: email.trim() || undefined })
            });
            if (res.ok) {
                const data = await res.json();
                setIdentityMatches(data.matches || []);
            }
        } catch (_) {
            // Silent fail for match check
        } finally {
            setMatchLoading(false);
        }
    }, [fName, lName, email]);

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
            setIdentityMatches([]); setMatchChecked(false);
            fetchUsers();
            showToast('User created successfully');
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
            showToast('Password reset successfully');
        } catch (err: any) {
            alert(err.message);
        } finally {
            setResetSubmitting(false);
        }
    }

    // Activate modal
    function openActivateModal(user: UserRow) {
        setActivateUser(user);
        setActivateEmail('');
        setActivateAction(user.login_status === 'INVITE_PENDING' ? 'SEND_INVITE' : 'SEND_INVITE');
        setActivateSubmitting(false);
        setActivateResult(null);
        setCopiedLink(false);
    }

    async function submitActivate(e: React.FormEvent) {
        e.preventDefault();
        if (!activateUser) return;
        setActivateSubmitting(true);
        try {
            const action = activateUser.login_status === 'INVITE_PENDING' ? 'RESEND_INVITE' : activateAction;
            const res = await fetch(`/api/admin/users/${activateUser.id}/activate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action,
                    email: activateEmail.trim() || undefined
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Failed to activate');
            setActivateResult(data);
            fetchUsers();
            showToast(action === 'ADD_EMAIL_ONLY' ? 'Email attached (no invite sent)' : action === 'RESEND_INVITE' ? 'Invite resent' : 'Invite sent');
        } catch (err: any) {
            alert(err.message);
        } finally {
            setActivateSubmitting(false);
        }
    }

    function copyInviteLink(url: string) {
        navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 3000);
    }

    function showToast(msg: string) {
        setToast(msg);
        setTimeout(() => setToast(null), 4000);
    }

    function getLoginStatusBadge(status?: string) {
        switch (status) {
            case 'NO_LOGIN':
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-500 border border-slate-700">NO LOGIN</span>;
            case 'INVITE_PENDING':
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30"><Send className="w-2.5 h-2.5" /> INVITE PENDING</span>;
            case 'ACTIVE':
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"><Check className="w-2.5 h-2.5" /> ACTIVE</span>;
            default:
                return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-800 text-slate-500 border border-slate-700">—</span>;
        }
    }

    function getFilteredUsers() {
        return users.filter(u => {
            // Tab filter
            if (viewTab === 'PLATFORM') {
                if (u.role !== 'ADMIN' && u.role !== 'OPS') return false;
            }
            if (viewTab === 'AGENTS') {
                if (u.role !== 'AGENT' && u.role !== 'MANAGER') return false;
                // Hide test/phase/deleted users
                if (u.first_name.startsWith('Phase ') || u.first_name.startsWith('Test ') || u.email.includes('deleted_') || u.email.includes('@test.com') || u.first_name.startsWith('Comp ') || u.first_name.startsWith('Internal ') || u.first_name.startsWith('Downline ') || u.first_name.startsWith('Mgr ') || u.first_name.startsWith('Owner ')) return false;
            }
            // Status filter
            if (filter === 'ACTIVE') return u.is_active;
            if (filter === 'DISABLED') return !u.is_active;
            if (filter === 'NO_LOGIN') return u.login_status === 'NO_LOGIN';
            if (filter === 'INVITE_PENDING') return u.login_status === 'INVITE_PENDING';
            return true;
        });
    }

    if (loading) return <div className="p-8 text-slate-500">Loading directory...</div>;

    const filteredUsers = getFilteredUsers();

    return (
        <div className="w-full relative space-y-6" data-testid="admin-users-page">
            {/* Toast */}
            {toast && (
                <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-lg shadow-lg text-sm font-medium flex items-center gap-2 animate-in slide-in-from-right">
                    <Check className="w-4 h-4" /> {toast}
                </div>
            )}

            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 mb-4">
                <p className="text-sm font-medium text-amber-300">
                    Create agencies, agency owners, managers, and agents from Agency Management. Use this page to manage platform-level identities and activate agent logins.
                </p>
            </div>
            <EntityHeader 
                title="User Management"
                subtitle="Manage global system users and agent identity activation."
                actions={
                    <div className="flex space-x-3">
                        <a 
                            href="/admin/agent-onboarding"
                            className="inline-flex items-center justify-center rounded-md bg-emerald-600 border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-emerald-700 transition-colors"
                        >
                            <Users className="mr-1.5 h-4 w-4" /> Bulk Agent Onboarding
                        </a>
                        <a 
                            href="/admin/agencies"
                            className="inline-flex items-center justify-center rounded-md bg-brand-navy border border-transparent px-4 py-2 text-[13px] font-medium text-white shadow-sm hover:bg-slate-800 transition-colors"
                        >
                            Create Agency in Agency Management
                        </a>
                        <button 
                            onClick={() => { setShowCreate(!showCreate); setIdentityMatches([]); setMatchChecked(false); }}
                            className="inline-flex items-center justify-center rounded-md bg-slate-800 border border-slate-700 px-4 py-2 text-[13px] font-medium text-slate-300 shadow-sm hover:bg-slate-700 hover:text-slate-100 transition-colors"
                        >
                            {showCreate ? 'Cancel Session' : <><Plus className="mr-1.5 h-4 w-4 text-slate-500" /> New Platform User</>}
                        </button>
                    </div>
                }
            />

            {/* Tabs & Filters */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-2">
                <div className="flex space-x-6">
                    {(['PLATFORM', 'AGENTS', 'AUDIT'] as const).map(tab => (
                        <button 
                            key={tab}
                            onClick={() => { setViewTab(tab); setFilter('ALL'); }}
                            className={`pb-2 text-sm font-medium border-b-2 transition-colors ${viewTab === tab ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
                        >
                            {tab === 'PLATFORM' ? 'Platform Identities' : tab === 'AGENTS' ? 'Agent Identities' : 'All Users Audit'}
                        </button>
                    ))}
                </div>
                <div className="flex items-center space-x-2">
                    {['ALL', 'ACTIVE', 'DISABLED', ...(viewTab === 'AGENTS' ? ['NO_LOGIN', 'INVITE_PENDING'] as const : [])].map(f => (
                        <button key={f} onClick={() => setFilter(f as any)} className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${filter === f ? 'bg-brand-navy text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
                            {f === 'NO_LOGIN' ? 'No Login' : f === 'INVITE_PENDING' ? 'Invite Pending' : f.charAt(0) + f.slice(1).toLowerCase()}
                        </button>
                    ))}
                </div>
            </div>

            {/* Reset Password Modal */}
            {resetUserId && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setResetUserId(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-8 w-full max-w-md mx-4 relative" onClick={e => e.stopPropagation()}>
                        <h3 className="text-xl font-normal text-slate-100 mb-1">Reset Password</h3>
                        <p className="text-sm text-slate-500 mb-6">Set a new key for <span className="font-medium text-slate-300">{resetUserName}</span></p>
                        <form onSubmit={submitResetPassword}>
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">New Password</label>
                            <input
                                autoFocus
                                required
                                type="text"
                                value={resetNewPwd}
                                onChange={e => setResetNewPwd(e.target.value)}
                                placeholder="Enter secure key..."
                                className="w-full border border-slate-700 rounded-lg p-3 text-[13px] font-mono mb-6 bg-slate-800 text-slate-200 placeholder-slate-500 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none transition-shadow"
                            />
                            <div className="flex gap-3">
                                <button type="button" onClick={() => setResetUserId(null)} className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 transition-colors">Cancel</button>
                                <button type="submit" disabled={resetSubmitting || !resetNewPwd} className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors">
                                    {resetSubmitting ? 'Updating...' : 'Confirm Reset'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Activate Identity Modal */}
            {activateUser && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center" onClick={() => setActivateUser(null)}>
                    <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 p-8 w-full max-w-lg mx-4 relative" onClick={e => e.stopPropagation()}>
                        {!activateResult ? (
                            <>
                                <div className="flex items-center gap-3 mb-1">
                                    <UserCheck className="w-5 h-5 text-brand-navy" />
                                    <h3 className="text-xl font-normal text-slate-100">
                                        {activateUser.login_status === 'INVITE_PENDING' ? 'Resend Invite' : 'Activate Identity'}
                                    </h3>
                                </div>
                                <p className="text-sm text-slate-500 mb-6">
                                    {activateUser.login_status === 'INVITE_PENDING' 
                                        ? `Resend invite to ${activateUser.first_name} ${activateUser.last_name}`
                                        : `Add email and optionally send invite to ${activateUser.first_name} ${activateUser.last_name}`
                                    }
                                </p>

                                <div className="bg-slate-800 rounded-lg p-4 mb-6 border border-slate-700">
                                    <div className="grid grid-cols-2 gap-3 text-[13px]">
                                        <div><span className="text-slate-500">Current Email:</span> <span className="text-slate-300 font-mono text-[11px]">{activateUser.email?.includes('placeholder') ? 'None (placeholder)' : activateUser.email}</span></div>
                                        <div><span className="text-slate-500">Login Status:</span> {getLoginStatusBadge(activateUser.login_status)}</div>
                                        <div><span className="text-slate-500">Organization:</span> <span className="text-slate-300">{activateUser.org_name || '—'}</span></div>
                                        <div><span className="text-slate-500">Role:</span> <span className="text-slate-300">{activateUser.role}</span></div>
                                    </div>
                                </div>

                                <form onSubmit={submitActivate}>
                                    {activateUser.login_status !== 'INVITE_PENDING' && (
                                        <>
                                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Real Email Address</label>
                                            <input
                                                autoFocus
                                                required
                                                type="email"
                                                value={activateEmail}
                                                onChange={e => setActivateEmail(e.target.value)}
                                                placeholder="agent@example.com"
                                                className="w-full border border-slate-700 rounded-lg p-3 text-[13px] mb-4 bg-slate-800 text-slate-200 placeholder-slate-500 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none transition-shadow"
                                            />

                                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-2">Action</label>
                                            <div className="flex gap-3 mb-6">
                                                <label className={`flex-1 flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${activateAction === 'SEND_INVITE' ? 'border-brand-navy bg-brand-navy/10' : 'border-slate-700 hover:bg-slate-800'}`}>
                                                    <input type="radio" name="action" checked={activateAction === 'SEND_INVITE'} onChange={() => setActivateAction('SEND_INVITE')} className="accent-brand-navy" />
                                                    <div>
                                                        <div className="text-[13px] font-medium text-slate-200">Send Invite</div>
                                                        <div className="text-[11px] text-slate-500">Attach email + send invite link</div>
                                                    </div>
                                                </label>
                                                <label className={`flex-1 flex items-center gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${activateAction === 'ADD_EMAIL_ONLY' ? 'border-brand-navy bg-brand-navy/10' : 'border-slate-700 hover:bg-slate-800'}`}>
                                                    <input type="radio" name="action" checked={activateAction === 'ADD_EMAIL_ONLY'} onChange={() => setActivateAction('ADD_EMAIL_ONLY')} className="accent-brand-navy" />
                                                    <div>
                                                        <div className="text-[13px] font-medium text-slate-200">Add Email Only</div>
                                                        <div className="text-[11px] text-slate-500">No invite sent</div>
                                                    </div>
                                                </label>
                                            </div>
                                        </>
                                    )}

                                    <div className="flex gap-3">
                                        <button type="button" onClick={() => setActivateUser(null)} className="flex-1 py-2.5 rounded-lg text-[13px] font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 transition-colors">Cancel</button>
                                        <button type="submit" disabled={activateSubmitting || (activateUser.login_status !== 'INVITE_PENDING' && !activateEmail)} className="flex-1 py-2.5 rounded-lg text-[13px] font-semibold text-white bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
                                            {activateSubmitting ? 'Processing...' : activateUser.login_status === 'INVITE_PENDING' ? <><RotateCw className="w-3.5 h-3.5" /> Resend Invite</> : activateAction === 'SEND_INVITE' ? <><Send className="w-3.5 h-3.5" /> Send Invite</> : <><Mail className="w-3.5 h-3.5" /> Attach Email</>}
                                        </button>
                                    </div>
                                </form>
                            </>
                        ) : (
                            /* Success result */
                            <div className="text-center">
                                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
                                    <Check className="w-6 h-6 text-emerald-400" />
                                </div>
                                <h3 className="text-lg font-medium text-slate-100 mb-2">
                                    {activateResult.action === 'ADD_EMAIL_ONLY' ? 'Email Attached' : activateResult.action === 'RESEND_INVITE' ? 'Invite Resent' : 'Invite Sent'}
                                </h3>
                                <p className="text-sm text-slate-500 mb-2">
                                    {activateResult.action === 'ADD_EMAIL_ONLY' 
                                        ? 'Email updated. No invite was sent. The agent cannot log in until an invite is sent and accepted.'
                                        : 'Invite link generated. Email queued for delivery.'
                                    }
                                </p>

                                {activateResult.invite_url && activateResult.action !== 'ADD_EMAIL_ONLY' && (
                                    <>
                                        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 mb-3 text-left">
                                            <div className="flex items-start gap-2">
                                                <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
                                                <p className="text-[12px] text-amber-300">
                                                    Email may not deliver to unverified recipients while SES is in sandbox mode. Use the copy link below to share the invite directly.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="bg-brand-navy/10 rounded-lg p-4 mb-4 border border-brand-navy/20 text-left">
                                            <label className="block text-[11px] font-semibold text-brand-navy tracking-wide mb-2">INVITE LINK</label>
                                            <div className="bg-slate-800 rounded-md border border-slate-700 p-2.5 mb-3">
                                                <code className="block text-[11px] text-slate-300 break-all select-all leading-relaxed">{activateResult.invite_url}</code>
                                            </div>
                                            <button 
                                                onClick={() => copyInviteLink(activateResult.invite_url)}
                                                className={`w-full py-2.5 rounded-lg text-[13px] font-semibold transition-colors flex items-center justify-center gap-2 ${copiedLink ? 'bg-emerald-600 text-white' : 'bg-brand-navy text-white hover:bg-slate-800'}`}
                                            >
                                                {copiedLink ? <><Check className="w-4 h-4" /> Link Copied to Clipboard</> : <><Copy className="w-4 h-4" /> Copy Invite Link</>}
                                            </button>
                                        </div>
                                    </>
                                )}

                                <button onClick={() => { setActivateUser(null); setActivateResult(null); }} className="w-full py-2.5 rounded-lg text-[13px] font-medium text-white bg-brand-navy hover:bg-slate-800 transition-colors">Done</button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {error && <div className="p-4 bg-red-500/10 text-red-400 rounded-md border border-red-500/30 text-sm font-medium">{error}</div>}

            {showCreate && (
                <div className="bg-transparent rounded-2xl border border-slate-700 border-dashed sys-tbl-shell overflow-hidden p-8 relative">
                    <h3 className="text-lg font-medium text-slate-200 mb-6">Provision Platform Identity</h3>
                    <form onSubmit={handleCreate} className="grid grid-cols-2 gap-x-6 gap-y-5 max-w-2xl">
                        <div>
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">First Name</label>
                            <input required value={fName} onChange={e => { setFName(e.target.value); setMatchChecked(false); }} onBlur={checkIdentityMatch} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all" />
                        </div>
                        <div>
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Last Name</label>
                            <input required value={lName} onChange={e => { setLName(e.target.value); setMatchChecked(false); }} onBlur={checkIdentityMatch} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Email Directory</label>
                            <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] bg-slate-800 text-slate-200 placeholder-slate-500 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all" />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Platform Role</label>
                            <select value={role} onChange={e => setRole(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] bg-slate-800 text-slate-200 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all">
                                <option value="OPS">OPS</option>
                                <option value="ADMIN">ADMIN</option>
                            </select>
                        </div>
                        <div className="col-span-2">
                            <label className="block text-[12px] font-medium text-slate-500 tracking-wide mb-1.5">Initial Access Key</label>
                            <input required type="text" value={pwd} onChange={e => setPwd(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-[14px] font-mono bg-slate-800 text-slate-200 placeholder-slate-500 focus:bg-slate-700 focus:border-brand-navy outline-none transition-all" placeholder="Set temporary payload..." />
                        </div>

                        {/* Identity Match Warning */}
                        {matchChecked && identityMatches.length > 0 && (
                            <div className="col-span-2 bg-amber-500/10 border border-amber-500/30 rounded-xl p-5">
                                <div className="flex items-start gap-3">
                                    <AlertTriangle className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
                                    <div className="flex-1">
                                        <h4 className="text-sm font-semibold text-amber-300 mb-2">Possible Existing Reporting Identity Found</h4>
                                        {identityMatches.filter(m => m.login_status === 'NO_LOGIN').map(m => (
                                            <div key={m.id} className="bg-slate-800 rounded-lg p-4 border border-amber-500/30 mb-2">
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-sm font-medium text-slate-200">{m.first_name} {m.last_name}</span>
                                                    {getLoginStatusBadge(m.login_status)}
                                                </div>
                                                <div className="grid grid-cols-2 gap-2 text-[12px] text-slate-400 mb-3">
                                                    <div>Policies: <span className="font-medium text-slate-200">{m.active_policies}</span></div>
                                                    <div>AP: <span className="font-medium text-emerald-400">${m.active_ap?.toLocaleString()}</span></div>
                                                    <div>Org: <span className="font-medium text-slate-200">{m.org_name || '—'}</span></div>
                                                    <div>Manager: <span className="font-medium text-slate-200">{m.reports_to_name || '—'}</span></div>
                                                    {m.aliases?.length > 0 && (
                                                        <div className="col-span-2">Aliases: <span className="font-medium text-slate-200">{m.aliases.join(', ')}</span></div>
                                                    )}
                                                </div>
                                                <div className="flex gap-2">
                                                    <button type="button" onClick={() => { setShowCreate(false); openActivateModal({...m, is_active: false, created_at: '', last_login_at: null, email: m.email} as any); }} className="px-3 py-1.5 text-[12px] font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md transition-colors flex items-center gap-1">
                                                        <Send className="w-3 h-3" /> Attach Email + Send Invite
                                                    </button>
                                                    <button type="button" onClick={() => { setShowCreate(false); setActivateUser({...m, is_active: false, created_at: '', last_login_at: null, email: m.email} as any); setActivateAction('ADD_EMAIL_ONLY'); }} className="px-3 py-1.5 text-[12px] font-medium text-slate-300 bg-slate-800 border border-slate-700 hover:bg-slate-700 rounded-md transition-colors flex items-center gap-1">
                                                        <Mail className="w-3 h-3" /> Attach Email Only
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        <p className="text-[11px] text-amber-400 mt-2">
                                            Creating a separate user will result in duplicate identities. Attach to the existing user to preserve reporting data.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {matchChecked && identityMatches.length === 0 && (
                            <div className="col-span-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 flex items-center gap-2">
                                <Check className="w-4 h-4 text-emerald-400" />
                                <span className="text-[12px] text-emerald-400 font-medium">No existing identity match found. Safe to create new user.</span>
                            </div>
                        )}

                        <div className="col-span-2 mt-4">
                            <button type="submit" disabled={createSubmitting} className="w-full sm:w-auto px-8 py-3 rounded-lg text-white font-medium text-[13px] bg-brand-navy hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm">
                                {createSubmitting ? 'Provisioning...' : 'Provision User Account'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="bg-slate-900 rounded-2xl border border-slate-800 sys-tbl-shell overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left align-middle border-collapse">
                        <thead className="bg-slate-950/60 border-b border-slate-800 text-slate-500 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3.5 whitespace-nowrap">User</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Role</th>
                                {(viewTab === 'AGENTS' || viewTab === 'AUDIT') && <th className="px-6 py-3.5 whitespace-nowrap">Organization</th>}
                                <th className="px-6 py-3.5 whitespace-nowrap">Status</th>
                                <th className="px-6 py-3.5 whitespace-nowrap">Login</th>
                                {viewTab === 'AUDIT' && (
                                    <>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Last Login</th>
                                        <th className="px-6 py-3.5 whitespace-nowrap">Created At</th>
                                    </>
                                )}
                                <th className="px-6 py-3.5 whitespace-nowrap text-right">Controls</th>
                            </tr>
                        </thead>
                        <tbody className="bg-transparent divide-y divide-slate-800">
                            {filteredUsers.map(u => {
                                const isHighlighted = highlightId === u.id;
                                const isPlaceholder = u.email?.includes('placeholder.local') || u.email?.includes('@metacoast.com');
                                
                                return (
                                <tr key={u.id} className={`${isHighlighted ? 'bg-amber-500/10 shadow-inner border-l-2 border-amber-400' : 'hover:bg-slate-800/40'} transition-all duration-700`}>
                                    <td className="px-6 py-4">
                                        <div className="font-medium text-[14px] text-slate-200 tracking-tight">{u.first_name} {u.last_name}</div>
                                        <div className="text-[13px] font-normal text-slate-500 mt-0.5">
                                            {isPlaceholder ? <span className="text-slate-600 italic">No email (reporting identity)</span> : u.email}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-800 text-slate-400 border border-slate-700">{u.role}</span>
                                    </td>
                                    {(viewTab === 'AGENTS' || viewTab === 'AUDIT') && (
                                        <td className="px-6 py-4 text-slate-400 text-[13px]">{u.org_name || '—'}</td>
                                    )}
                                    <td className="px-6 py-4">
                                        {u.is_active ? (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Active</span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-800 text-slate-500 border border-slate-700">Suspended</span>
                                        )}
                                    </td>
                                    <td className="px-6 py-4">
                                        {getLoginStatusBadge(u.login_status)}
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
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                            {u.login_status === 'NO_LOGIN' && (
                                                <button onClick={() => openActivateModal(u)} className="text-[12px] font-medium text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 hover:bg-emerald-500/20 px-3 py-1.5 rounded-md shadow-sm transition-colors flex items-center gap-1">
                                                    <Mail className="w-3 h-3" /> Add Email
                                                </button>
                                            )}
                                            {u.login_status === 'INVITE_PENDING' && (
                                                <button onClick={() => openActivateModal(u)} className="text-[12px] font-medium text-amber-400 hover:text-amber-300 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 px-3 py-1.5 rounded-md shadow-sm transition-colors flex items-center gap-1">
                                                    <RotateCw className="w-3 h-3" /> Resend
                                                </button>
                                            )}
                                            {u.login_status === 'ACTIVE' && (
                                                <button onClick={() => openResetModal(u)} className="text-[12px] font-medium text-slate-400 hover:text-slate-300 bg-slate-800 border border-slate-700 hover:bg-slate-700 px-3 py-1.5 rounded-md shadow-sm transition-colors">Reset Pwd</button>
                                            )}
                                            <button 
                                                onClick={() => toggleStatus(u.id, u.is_active)} 
                                                className={`text-[12px] font-medium px-3 py-1.5 rounded-md shadow-sm transition-colors border ${u.is_active ? 'text-red-400 hover:text-red-300 bg-slate-800 hover:bg-red-500/10 border-red-500/30' : 'text-slate-400 hover:text-slate-300 bg-slate-800 hover:bg-slate-700 border-slate-700'}`}
                                            >
                                                {u.is_active ? 'Disable' : 'Reactivate'}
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
        </div>
    );
}
