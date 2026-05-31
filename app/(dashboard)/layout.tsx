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

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { data: user, isLoading, isError, error, refetch } = useUser();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && (isError || !user)) {
            router.replace('/auth');
        }
    }, [isLoading, isError, user, router]);

    if (isLoading || isError || !user) return <FullPageLoader />;

    return (
        <div className="flex h-screen dashboard-shell overflow-hidden font-sans">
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


