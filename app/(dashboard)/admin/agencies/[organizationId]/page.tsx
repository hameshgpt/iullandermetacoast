'use client';

import React, { useState, useEffect } from 'react';
import { CheckCircle2, Circle, Clock, Mail, AlertCircle, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function AgencyOverviewPage({ params }: { params: { organizationId: string } }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Invite form state
    const [inviteFName, setInviteFName] = useState('');
    const [inviteLName, setInviteLName] = useState('');
    const [inviteEmail, setInviteEmail] = useState('');
    const [inviting, setInviting] = useState(false);
    const [inviteError, setInviteError] = useState('');
    const [inviteSuccess, setInviteSuccess] = useState('');

    const router = useRouter();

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
        setInviteError('');
        setInviteSuccess('');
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
            setInviteSuccess('Invite sent successfully!');
            setInviteFName('');
            setInviteLName('');
            setInviteEmail('');
            fetchData(); // Refresh checklist & invite status
        } catch (err: any) {
            setInviteError(err.message);
        } finally {
            setInviting(false);
        }
    }

    async function handleResendInvite() {
        if (!data?.invite?.email) return;
        if (inviting) return;
        setInviting(true);
        setInviteError('');
        setInviteSuccess('');
        try {
            // Need to get the invite ID first if we want to resend, or just POST a new invite which overwrites
            // The route /api/agency/team/invites POST actually handles upsert/resend if it's the same email
            // So we'll just re-trigger it.
            const res = await fetch(`/api/agency/team/invites`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    organization_id: params.organizationId,
                    first_name: invite.first_name || 'Agency',
                    last_name: invite.last_name || 'Owner',
                    email: data.invite.email,
                    invited_role: 'ORG_OWNER'
                })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error?.message || 'Failed to resend invite');
            setInviteSuccess('Invite resent successfully!');
            fetchData();
        } catch (err: any) {
            setInviteError(err.message);
        } finally {
            setInviting(false);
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
            {/* Setup Checklist */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl p-6">
                <h3 className="text-base font-semibold text-slate-100 mb-1">Agency Setup Checklist</h3>
                <p className="text-sm text-slate-500 mb-6">Complete these steps to fully activate the agency for production.</p>

                <div className="space-y-4">
                    {checklistItems.map((item, i) => (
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
                    {inviteError && <div className="mb-4 p-3 bg-red-500/10 text-red-400 rounded-md border border-red-500/30 text-sm font-medium">{inviteError}</div>}
                    {inviteSuccess && <div className="mb-4 p-3 bg-emerald-500/10 text-emerald-400 rounded-md border border-emerald-500/30 text-sm font-medium">{inviteSuccess}</div>}

                    {invite ? (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between p-4 bg-slate-800 border border-slate-700 rounded-lg">
                                <div>
                                    <div className="text-sm font-medium text-slate-100">{invite.email}</div>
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
                                <button 
                                    onClick={handleResendInvite}
                                    disabled={inviting}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 border border-slate-700 text-slate-300 text-sm font-medium rounded-lg hover:bg-slate-700 transition-colors disabled:opacity-50"
                                >
                                    {inviting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />}
                                    Resend Invite
                                </button>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={handleInvite} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[12px] font-medium text-slate-500 mb-1.5">First Name</label>
                                    <input required value={inviteFName} onChange={e => setInviteFName(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-brand-navy" />
                                </div>
                                <div>
                                    <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Last Name</label>
                                    <input required value={inviteLName} onChange={e => setInviteLName(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-brand-navy" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Email Address</label>
                                <input required type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-200 placeholder-slate-500 outline-none focus:border-brand-navy" />
                            </div>
                            <div>
                                <label className="block text-[12px] font-medium text-slate-500 mb-1.5">Role</label>
                                <input disabled value="ORG_OWNER" className="w-full border border-slate-700 rounded-lg p-2.5 text-sm bg-slate-800 text-slate-500 outline-none cursor-not-allowed" />
                            </div>
                            <button 
                                type="submit" 
                                disabled={inviting}
                                className="w-full mt-2 px-4 py-2.5 bg-brand-navy text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 shadow-sm flex items-center justify-center gap-2"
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
