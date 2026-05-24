'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { EntityHeader } from '@/components/ui/entity-header';

export default function MarketingAnalyticsLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    const isAdPerformance = pathname.includes('/ad-performance');
    const isCarrierReplacement = pathname.includes('/carrier-replacement');
    const isCampaignRoi = pathname.includes('/campaign-roi');
    const isCallReports = pathname.includes('/call-reports');
    const isCallPerformance = pathname.includes('/call-performance');

    return (
        <div className="w-full relative space-y-6" data-testid="marketing-analytics-layout">
            <EntityHeader 
                title="Marketing Analytics"
                subtitle="Track paid media efficiency, replacement performance, and acquisition ROI."
            />

            <div className="border-b border-slate-200">
                <nav className="-mb-px flex space-x-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
                    <Link
                        href="/admin/marketing/ad-performance"
                        className={`${isAdPerformance ? 'border-brand-navy text-brand-navy font-bold' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Ad Performance
                    </Link>
                    <Link
                        href="/admin/marketing/call-performance"
                        className={`${isCallPerformance ? 'border-brand-navy text-brand-navy font-bold' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Call Performance
                    </Link>
                    <Link
                        href="/admin/marketing/call-reports"
                        className={`${isCallReports ? 'border-brand-navy text-brand-navy font-bold' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Call Reports
                    </Link>
                    <Link
                        href="/admin/marketing/carrier-replacement"
                        className={`${isCarrierReplacement ? 'border-brand-navy text-brand-navy font-bold' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Carrier Replacement
                    </Link>
                    <Link
                        href="/admin/marketing/campaign-roi"
                        className={`${isCampaignRoi ? 'border-brand-navy text-brand-navy font-bold' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Campaign ROI
                    </Link>
                </nav>
            </div>

            <div className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-12">
                {children}
            </div>
        </div>
    );
}
