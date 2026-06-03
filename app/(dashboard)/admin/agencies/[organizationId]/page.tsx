'use client';

import React, { useState, useEffect } from 'react';
import { CheckCircle2, Circle, Clock, Mail, AlertCircle, RefreshCw, Copy, ExternalLink, AlertTriangle, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

type Toast = { id: number; type: 'success' | 'error'; message: string };
let toastCounter = 0;

export default function AgencyOverviewPage({ params }: { params: { organizationId: string } }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Invite form state
    const [inviteFName, setInviteFName] = useState('');
    const [inviteLName, setInviteLName] = useState('');
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviting, setInviting] = useState(false);

    // Invite link (returned by API after invite is created)
    const [inviteUrl, setInviteUrl] = useState('');

    // Toasts
    const [toasts, setToasts] = useState<Toast[]>([]);

    const router = useRouter();

    function showToast(type: 'success' | 'error', message: string) {
        const id = ++toastCounter;
        setToasts(prev => [...prev, { id, type, message }]);
        setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 5000);
    }

    useEffect(() => {
        fetchData();
    }, [params.organizationId]);

    async function fetchData() {
        try {
            const res = await fetch(`/api/admin/agencies/${params.organizationId}`);
            if (!res.ok) throw new Error('Failed to load agency overview');
            const json = await res.json();
            setData(json);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleInvite(e: React.FormEvent) {
        e.preventDefault();
        if (inviting) return;
        setInviting(true);
        setInviteUrl('');
        try {
            const res = await fetch(`/api/agency/team/invites`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    organization_id: params.organizationId,
                    first_name: inviteFName,
                    last_name: inviteLName,
                    email: inviteEmail,
                    invited_role: 'ORG_OWNER'
                })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error?.message || 'Failed to send invite');

            // Capture invite URL for Copy Link fallback
            if (json.inviteUrl) {
                setInviteUrl(json.inviteUrl);
            }

            showToast('success', `Invite sent to ${inviteEmail}. Email queued for delivery.`);
            setInviteFName('');
            setInviteLName('');
            setInviteEmail('');
            fetchData(); // Refresh checklist & invite status
        } catch (err: any) {
            showToast('error', err.message);
        } finally {
            setInviting(false);
        }
    }

    async function handleResendInvite() {
        if (!data?.invite?.email) return;
        if (inviting) return;
        setInviting(true);
        setInviteUrl('');
        try {
            const res = await fetch(`/api/agency/team/invites`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    organization_id: params.organizationId,
                    first_name: data.invite.first_name || 'Agency',
                    last_name: data.invite.last_name || 'Owner',
                    email: data.invite.email,
                    invited_role: 'ORG_OWNER'
                })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error?.message || 'Failed to resend invite');

            if (json.inviteUrl) {
                setInviteUrl(json.inviteUrl);
            }

            showToast('success', `Invite resent to ${data.invite.email}. Email queued for delivery.`);
            fetchData();
        } catch (err: any) {
            showToast('error', err.message);
        } finally {
            setInviting(false);
        }
    }

    async function copyInviteLink() {
        if (!inviteUrl) return;
        try {
            await navigator.clipboard.writeText(inviteUrl);
            showToast('success', 'Invite link copied to clipboard. Send it manually if email was not received.');
        } catch {
            // Fallback for clipboard API failure
            showToast('error', 'Failed to copy. Select and copy the link manually.');
        }
    }

    if (loading) return <div className="p-8 text-slate-500">Loading agency overview...</div>;
    if (error) return <div className="p-8 text-red-400 font-medium">{error}</div>;

    const checklist = data?.checklist || {};
    const invite = data?.invite;

    const checklistItems = [
        { key: 'profile_created', label: 'Agency profile created', active: checklist.profile_created },
        { key: 'schedule_applied', label: 'Agency comp schedule applied', active: checklist.schedule_applied },
        { key: 'owner_invited', label: 'Agency owner invited', active: checklist.owner_invited },
        { key: 'owner_accepted', label: 'Agency owner accepted invite', active: checklist.owner_accepted },
        { key: 'team_created', label: 'Team members created', active: checklist.team_created },
        { key: 'user_comp_configured', label: 'User comp configured', active: checklist.user_comp_configured },
        { key: 'ready_for_policy', label: 'Ready for first policy', active: checklist.ready_for_policy },
    ];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start" data-testid="agency-overview-page">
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

            {/* Setup Checklist */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6">
                <h3 className="text-base font-semibold text-slate-100 mb-1">Agency Setup Checklist</h3>
                <p className="text-sm text-slate-500 mb-6">Complete these steps to fully activate the agency for production.</p>

                <div className="space-y-4">
                    {checklistItems.map((item) => (
                        <div key={item.key} className="flex items-center gap-3">
                            {item.active ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                            ) : (
                                <Circle className="w-5 h-5 text-slate-700 flex-shrink-0" />
                            )}
                            <span className={`text-sm font-medium ${item.active ? 'text-slate-100' : 'text-slate-500'}`}>
                                {item.label}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Invite Owner Section */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col">
                <div className="p-6 border-b border-slate-800 bg-slate-950/60">
                    <h3 className="text-base font-semibold text-slate-100 mb-1">Invite Agency Owner</h3>
                    <p className="text-sm text-slate-500">Provision the primary organizational administrator.</p>
                </div>

                <div className="p-6">
                    {/* Invite URL banner — shown after invite is sent/resent */}
                    {inviteUrl && (
                        <div className="mb-5 p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl space-y-3">
                            <div className="flex items-center gap-2">
                                <ExternalLink className="w-4 h-4 text-blue-400 flex-shrink-0" />
                                <span className="text-sm font-semibold text-blue-300">Invite Link</span>
                            </div>
                            <p className="text-[12px] text-slate-400">
                                If the recipient did not receive the email, copy this link and send it manually. This link expires in 7 days.
                            </p>
                            <div className="flex items-center gap-2">
                                <input
                                    readOnly
                                    value={inviteUrl}
                                    className="flex-1 bg-slate-800 border border-slate-700 rounded-lg p-2 text-[12px] text-slate-300 font-mono outline-none select-all"
                                    onClick={e => (e.target as HTMLInputElement).select()}
                                />
                                <button
                                    onClick={copyInviteLink}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-[12px] font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-500 transition-colors shadow-sm"
                                >
                                    <Copy className="w-3.5 h-3.5" /> Copy Link
                                </button>
                            </div>
                        </div>
                    )}

                    {invite ? (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between p-4 bg-slate-800 border border-slate-700 rounded-lg">
                                <div>
                                    <div className="text-sm font-medium text-slate-100">{invite.email}</div>
                                    {invite.first_name && (
                                        <div className="text-[12px] text-slate-400 mt-0.5">
                                            {invite.first_name} {invite.last_name}
                                        </div>
                                    )}
                                    <div className="text-[12px] text-slate-500 mt-1 flex items-center gap-2">
                                        <Clock className="w-3 h-3" />
                                        Sent: {new Date(invite.sent_at).toLocaleString()}
                                    </div>
                                    {invite.accepted_at && (
                                        <div className="text-[12px] text-emerald-400 font-medium mt-1">
                                            Accepted: {new Date(invite.accepted_at).toLocaleString()}
                                        </div>
                                    )}
                                </div>
                                <div className="text-right">
                                    <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                                        invite.status === 'ACCEPTED' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                                        invite.status === 'PENDING' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                                        'bg-slate-800 text-slate-400 border-slate-700'
                                    }`}>
                                        {invite.status}
                                    </span>
                                </div>
                            </div>

                            {invite.status !== 'ACCEPTED' && (
                                <div className="flex gap-2">
                                    <button 
                                        onClick={handleResendInvite}
                                        disabled={inviting}
                                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-700 transition-colors disabled:opacity-50"
                                    >
                                        {inviting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                                        Resend Invite
                                    </button>
                                </div>
                            )}

                            {invite.status !== 'ACCEPTED' && !inviteUrl && (
                                <div className="p-3 bg-amber-500/5 border border-amber-500/20 rounded-lg">
                                    <div className="flex items-start gap-2">
                                        <AlertCircle className="w-4 h-4 text-amber-500/70 mt-0.5 flex-shrink-0" />
                                        <p className="text-[12px] text-slate-400">
                                            If the recipient did not receive the email, click <strong className="text-slate-300">Resend Invite</strong> and then use <strong className="text-slate-300">Copy Link</strong> to send the invite link manually.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={handleInvite} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[12px] font-medium text-slate-500 mb-1.5">First Name</label>
                                    <input required value={inviteFName} onChange={e => setInviteFName(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500" />
                                </div>
                                <div>
                                    <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Last Name</label>
                                    <input required value={inviteLName} onChange={e => setInviteLName(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Email Address</label>
                                <input required type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500" />
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Role</label>
                                <input disabled value="ORG_OWNER" className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-500 outline-none cursor-not-allowed" />
                            </div>
                            <button 
                                type="submit" 
                                disabled={inviting}
                                className="w-full mt-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-500 transition-colors disabled:opacity-50 shadow-sm flex items-center justify-center gap-2"
                            >
                                {inviting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                                {inviting ? 'Sending...' : 'Send Invite'}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
