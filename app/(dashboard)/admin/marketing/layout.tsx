'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { EntityHeader } from '@/components/ui/entity-header';
import { useUser, hasCapability } from '@/hooks/use-user';

export default function MarketingAnalyticsLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { data: user } = useUser();

    const isAdPerformance = pathname.includes('/ad-performance');
    const isCarrierReplacement = pathname.includes('/carrier-replacement');
    const isCampaignRoi = pathname.includes('/campaign-roi');
    const isCallReports = pathname.includes('/call-reports');
    const isCallPerformance = pathname.includes('/call-performance');

    const isAdminOps = hasCapability(user, ['ADMIN', 'OPS']);
    const isAgencyLevel = ['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(user?.membership_role || '');

    // Tabs: agency owners only see Ad Performance (the only org-scoped API)
    // Call Performance, Call Reports, Carrier Replacement, Campaign ROI are NOT org-scoped
    const tabs = [
        { label: 'Ad Performance', href: '/admin/marketing/ad-performance', active: isAdPerformance, show: true },
        { label: 'Call Performance', href: '/admin/marketing/call-performance', active: isCallPerformance, show: isAdminOps },
        { label: 'Call Reports', href: '/admin/marketing/call-reports', active: isCallReports, show: isAdminOps },
        { label: 'Carrier Replacement', href: '/admin/marketing/carrier-replacement', active: isCarrierReplacement, show: isAdminOps },
        { label: 'Campaign ROI', href: '/admin/marketing/campaign-roi', active: isCampaignRoi, show: isAdminOps },
    ];

    const visibleTabs = tabs.filter(t => t.show);

    // If agency owner is on a restricted tab, redirect to ad-performance
    if (isAgencyLevel && !isAdPerformance && (isCallPerformance || isCallReports || isCarrierReplacement || isCampaignRoi)) {
        return (
            <div className="w-full relative space-y-6" data-testid="marketing-analytics-layout">
                <EntityHeader 
                    title="Marketing Analytics"
                    subtitle="You do not have access to this section."
                />
                <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-12">
                    <div className="bg-slate-900 rounded-xl border border-slate-800 p-12 text-center">
                        <p className="text-sm text-slate-400 mb-4">This tab is available to Meta Coast operations only.</p>
                        <Link href="/admin/marketing/ad-performance" className="inline-flex items-center px-4 py-2 text-sm font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-500 transition-colors">
                            Go to Ad Performance
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full relative space-y-6" data-testid="marketing-analytics-layout">
            <EntityHeader 
                title="Marketing Analytics"
                subtitle={isAgencyLevel 
                    ? "Ad performance metrics scoped to your agency."
                    : "Track paid media efficiency, replacement performance, and acquisition ROI."
                }
            />

            {/* Org scope badge for agency owners */}
            {isAgencyLevel && (
                <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto -mt-2">
                    <span className="inline-flex items-center px-3 py-1 text-[11px] font-semibold tracking-wider uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
                        Scoped to your agency
                    </span>
                </div>
            )}

            <div className="border-b border-slate-800">
                <nav className="-mb-px flex space-x-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
                    {visibleTabs.map(tab => (
                        <Link
                            key={tab.href}
                            href={tab.href}
                            className={`${tab.active ? 'border-emerald-400 text-slate-100 font-bold' : 'border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-200'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                        >
                            {tab.label}
                        </Link>
                    ))}
                </nav>
            </div>

            <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-12">
                {children}
            </div>
        </div>
    );
}
