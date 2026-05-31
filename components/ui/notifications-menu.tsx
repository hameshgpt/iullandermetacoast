'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Bell, CheckCircle2, AlertCircle, TrendingDown, Target, ShieldAlert, Award, ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';

export function NotificationsMenu() {
    const [isOpen, setIsOpen] = useState(false);
    const queryClient = useQueryClient();

    const { data: response } = useQuery({
        queryKey: ['system-notifications'],
        queryFn: () => apiClient<any>('/api/notifications', { cache: 'no-store' }),
        refetchInterval: 60000 // Poll idly 1/min efficiently replacing old cron limits
    });

    const markReadMutation = useMutation({
        mutationFn: () => apiClient<any>('/api/notifications/mark-read', { method: 'PATCH' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['system-notifications'] });
        }
    });

    const notifications = response?.data?.notifications || [];
    const unreadCount = response?.data?.unreadCount || 0;

    const getIcon = (category: string, signal: string) => {
        if (category === 'OPERATIONAL' || signal.includes('NEEDS_REVIEW')) return <ShieldAlert className="w-4 h-4 text-rose-400" />;
        if (category === 'MOTIVATIONAL' || signal === 'ACHIEVEMENT_UNLOCKED') return <Award className="w-4 h-4 text-emerald-400" />;
        if (signal === 'CRITICAL_UNDER') return <TrendingDown className="w-4 h-4 text-rose-400" />;
        if (signal === 'WEAK_MARGIN') return <AlertCircle className="w-4 h-4 text-amber-400" />;
        if (signal === 'GOAL_UPDATED') return <Target className="w-4 h-4 text-blue-400" />;
        return <Bell className="w-4 h-4 text-slate-500" />;
    };

    return (
        <div className="relative">
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 rounded-full text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                aria-label="Notifications"
            >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-rose-500 ring-2 ring-slate-900" />
                )}
            </button>

            {isOpen && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
                    <div className="absolute right-0 mt-2 w-80 lg:w-96 bg-slate-900 rounded-xl shadow-2xl border border-slate-800 z-50 overflow-hidden fade-in origin-top-right">
                        <div className="flex items-center justify-between px-4 py-3 bg-slate-950/60 border-b border-slate-800">
                            <h3 className="font-bold text-slate-200 text-sm">Notifications</h3>
                            {unreadCount > 0 && (
                                <button 
                                    onClick={() => markReadMutation.mutate()}
                                    className="text-[12px] font-medium tracking-wide text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1"
                                >
                                    <CheckCircle2 className="w-3 h-3" /> Mark read
                                </button>
                            )}
                        </div>
                        
                        <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
                            {notifications.length === 0 ? (
                                <div className="px-4 py-8 text-center flex flex-col items-center justify-center">
                                    <Bell className="w-8 h-8 text-slate-700 mb-2" />
                                    <p className="text-sm font-medium text-slate-500">You&apos;re all caught up.</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-800">
                                    {notifications.map((n: any) => (
                                        <div key={n.id} className={`p-4 transition-colors ${n.is_read ? 'opacity-70 bg-slate-900 hover:bg-slate-800/60' : 'bg-slate-800/30 hover:bg-slate-800/50'}`}>
                                            <div className="flex gap-3">
                                                <div className="flex-shrink-0 mt-0.5">
                                                    {getIcon(n.category, n.signal)}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className={`text-sm tracking-tight ${n.is_read ? 'text-slate-300 font-semibold' : 'text-slate-100 font-bold'}`}>
                                                        {n.title}
                                                    </p>
                                                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                                                        {n.message}
                                                    </p>
                                                    <div className="flex items-center justify-between mt-2">
                                                        <span className="text-[11px] font-medium tracking-wide text-slate-500">
                                                            {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                                                        </span>
                                                        {n.link_target && (
                                                            <Link 
                                                                href={n.link_target} 
                                                                onClick={() => setIsOpen(false)}
                                                                className="text-xs font-bold text-emerald-400 hover:text-emerald-300 hover:underline inline-flex items-center gap-0.5"
                                                            >
                                                                View <ArrowRight className="w-3 h-3" />
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
