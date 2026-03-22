'use client';

import * as React from 'react';
import { Sidebar } from '@/components/layout/sidebar';
import { Topbar } from '@/components/layout/topbar';
import { GlobalCommandBar } from '@/components/layout/global-command-bar';
import { useUser } from '@/hooks/use-user';
import { AgentAchievementProvider } from '@/components/ui/agent-achievement-provider';
import { LiveWinsTicker } from '@/components/layout/live-wins-ticker';
import { FullPageLoader } from '@/components/ui/loading-spinner';
import { ErrorState } from '@/components/ui/error-state';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { data: user, isLoading, isError, error, refetch } = useUser();

    if (isLoading) return <FullPageLoader />;
    if (isError || !user) {
        return (
            <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
                <div className="max-w-md w-full">
                    <ErrorState 
                        title="Authentication Failed" 
                        message={error?.message || "Please log in to access the Meta Coast Financial CRM."} 
                        retry={refetch} 
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
            <GlobalCommandBar />
            <AgentAchievementProvider />
            <Sidebar />
            <div className="flex flex-col flex-1 min-w-0 overflow-hidden relative">
                <Topbar user={user} />
                <main className="flex-1 overflow-y-auto w-full focus:outline-none custom-scrollbar">
                    <LiveWinsTicker />
                    {/* The core content injection container wrapped inside precise standardized gutters */}
                    <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
