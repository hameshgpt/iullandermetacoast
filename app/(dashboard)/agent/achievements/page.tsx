'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { Trophy, ArrowLeft, Lock } from 'lucide-react';

export default function AchievementsPage() {
    const { data: response, isLoading } = useQuery({
        queryKey: ['dashboard-achievements'],
        queryFn: () => apiClient<any>('/api/dashboards/achievements'),
    });

    const achievements = response?.data || [];

    return (
        <div className="max-w-3xl mx-auto py-12 px-4 fade-in">
            <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-slate-200 transition-colors mb-8 group"
            >
                <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
                Back to Dashboard
            </Link>

            <div className="bg-slate-900 rounded-2xl shadow-xl border border-slate-800 overflow-hidden">
                <div className="px-8 py-10 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-6">
                        <Trophy className="w-8 h-8 text-amber-400" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-100 mb-3">
                        Achievements
                    </h1>
                    <p className="text-sm text-slate-400 max-w-md mx-auto">
                        Agent achievements are coming soon. Track your milestones,
                        unlock badges, and compete with your team.
                    </p>
                </div>

                {/* Show any existing achievements */}
                {isLoading ? (
                    <div className="px-8 pb-8">
                        <div className="h-12 bg-slate-800/60 rounded-lg animate-pulse" />
                    </div>
                ) : achievements.length > 0 ? (
                    <div className="border-t border-slate-800 px-8 py-6">
                        <h2 className="text-sm font-semibold text-slate-300 mb-4">
                            Your Unlocked Achievements
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {achievements.map((ach: any) => (
                                <div
                                    key={ach.achievement_id}
                                    className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700/50"
                                >
                                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                                        <Trophy className="w-4 h-4 text-emerald-400" />
                                    </div>
                                    <div>
                                        <div className="text-sm font-medium text-slate-200">
                                            {ach.achievement_id?.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}
                                        </div>
                                        <div className="text-xs text-slate-500">
                                            {new Date(ach.created_at).toLocaleDateString()}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="border-t border-slate-800 px-8 py-6 flex items-center gap-3">
                        <Lock className="w-4 h-4 text-slate-600" />
                        <span className="text-sm text-slate-500">
                            No achievements unlocked yet — keep selling!
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
}
