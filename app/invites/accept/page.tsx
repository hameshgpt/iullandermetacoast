'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, CheckCircle2 } from 'lucide-react';

import { Suspense } from 'react';

function InviteAcceptContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        if (!token) {
            setError('Invalid or missing invitation link. Please request a new invite from your agency administrator.');
        }
    }, [token]);

    async function handleAccept(e: React.FormEvent) {
        e.preventDefault();
        if (submitting || !token) return;
        setSubmitting(true);
        setError('');

        try {
            const res = await fetch('/api/invites/accept', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ invite_token: token, password })
            });
            const data = await res.json();
            
            if (!res.ok) {
                throw new Error(data.error?.message || 'Failed to accept invitation');
            }
            
            setSuccess(true);
            setTimeout(() => {
                router.push('/auth');
            }, 3000);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    if (!token && !error) return null;

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="text-center">
                    <div className="mx-auto h-12 w-12 bg-brand-navy rounded-xl flex items-center justify-center shadow-lg">
                        <Lock className="h-6 w-6 text-white" />
                    </div>
                    <h2 className="mt-6 text-center text-3xl font-extrabold text-slate-900 tracking-tight">
                        Accept Invitation
                    </h2>
                    <p className="mt-2 text-center text-sm text-slate-600">
                        Secure your account to join the agency platform.
                    </p>
                </div>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-4 shadow-xl shadow-slate-200/40 sm:rounded-2xl sm:px-10 border border-slate-100">
                    {success ? (
                        <div className="text-center py-8">
                            <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500 mb-4" />
                            <h3 className="text-xl font-medium text-slate-900">Account Created</h3>
                            <p className="mt-2 text-sm text-slate-500">Redirecting to login...</p>
                        </div>
                    ) : (
                        <form className="space-y-6" onSubmit={handleAccept}>
                            {error && (
                                <div className="p-4 bg-red-50 text-red-600 rounded-lg border border-red-100 text-sm font-medium">
                                    {error}
                                </div>
                            )}

                            <div>
                                <label className="block text-[13px] font-medium text-slate-700 tracking-wide mb-1.5">
                                    Set Password
                                </label>
                                <div className="mt-1">
                                    <input
                                        type="password"
                                        required
                                        disabled={!token}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Min. 8 characters"
                                        className="appearance-none block w-full px-4 py-3 border border-slate-300 rounded-lg shadow-sm placeholder-slate-400 focus:outline-none focus:ring-brand-navy focus:border-brand-navy text-[14px]"
                                    />
                                </div>
                            </div>

                            <div>
                                <button
                                    type="submit"
                                    disabled={submitting || !token || password.length < 8}
                                    className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-[14px] font-medium text-white bg-brand-navy hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-navy disabled:opacity-50 transition-colors"
                                >
                                    {submitting ? 'Authenticating...' : 'Secure Account'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function InviteAcceptPage() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <InviteAcceptContent />
        </Suspense>
    );
}
