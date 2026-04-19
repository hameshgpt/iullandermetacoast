'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ShieldCheck } from 'lucide-react';

export default function LoginPage() {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');

    const mutation = useMutation({
        mutationFn: async () => {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (!res.ok || !data.ok) throw new Error(data.error?.message || 'Login failed');
            return data;
        },
        onSuccess: (data: any) => {
            queryClient.clear();
            if (data?.data?.role === 'RECRUITER') {
                router.push('/recruiting');
            } else {
                router.push('/dashboard');
            }
            router.refresh();
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate();
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-white to-slate-100 py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
            {/* Subtle radial depth */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-navy/5 rounded-full blur-[100px] pointer-events-none opacity-40"></div>

            <div className="max-w-md w-full bg-white p-10 rounded-xl shadow-[0_4px_24px_rgba(0,0,0,0.04)] border border-slate-300 relative z-10">
                <div className="text-center flex flex-col items-center mb-8">
                    <img src="/mcf_logo_final_transparent.png" alt="Meta Coast Financial" className="h-[84px] w-auto object-contain mb-10" />
                    <p className="mb-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        Meta Coast Financial • Internal Operations
                    </p>
                    <h2 className="text-2xl font-black text-brand-navy tracking-tight">System Access</h2>
                </div>
                
                <form className="space-y-6" onSubmit={handleSubmit}>
                    {mutation.isError && (
                        <ErrorState message={mutation.error.message} className="py-2 px-3 text-sm rounded-lg" />
                    )}
                    
                    <div className="space-y-5">
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Email address</label>
                            <input
                                name="email"
                                type="email"
                                required
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                className="appearance-none relative block w-full px-4 py-3 border border-slate-300 placeholder-slate-400 text-brand-navy font-semibold rounded focus:outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition-colors sm:text-sm bg-slate-50 focus:bg-white shadow-sm"
                                placeholder="name@metacoastfinancial.com"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wide mb-2">Password</label>
                            <input
                                name="password"
                                type="password"
                                required
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                className="appearance-none relative block w-full px-4 py-3 border border-slate-300 placeholder-slate-400 text-brand-navy font-semibold rounded focus:outline-none focus:ring-1 focus:ring-brand-navy focus:border-brand-navy transition-colors sm:text-sm bg-slate-50 focus:bg-white shadow-sm"
                                placeholder="••••••••"
                            />
                        </div>
                    </div>

                    <div className="pt-4">
                        <button
                            type="submit"
                            disabled={mutation.isPending}
                            className="group relative w-full flex justify-center items-center py-3.5 px-4 border border-transparent text-sm font-bold rounded text-white bg-brand-navy hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-navy shadow-sm transition-colors duration-150 disabled:opacity-50 transform duration-200 hover:shadow-md active:scale-[0.98]"
                        >
                            {mutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                            Sign In Securely
                        </button>
                    </div>
                    
                    <div className="flex flex-col items-center gap-5 mt-8 border-t border-slate-100 pt-6">
                        <button type="button" onClick={() => alert('Password reset placeholder. Admin recovery requested.')} className="text-xs font-medium text-slate-400 hover:text-brand-navy transition-colors">
                            Need access assistance? Contact your administrator.
                        </button>
                        
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            <ShieldCheck className="w-3.5 h-3.5" /> Authorized internal system • Activity monitored
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
