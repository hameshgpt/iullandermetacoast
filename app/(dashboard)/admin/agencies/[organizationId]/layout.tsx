'use client';

import React, { useEffect, useState } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function AgencyAdminLayout({ children, params }: { children: React.ReactNode, params: { organizationId: string } }) {
    const pathname = usePathname();
    const [agencyName, setAgencyName] = useState('Agency Details');
    
    useEffect(() => {
        // Fetch agency name (optional enhancement)
        fetch('/api/admin/agencies')
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    const ag = data.agencies.find((a: any) => a.id === params.organizationId);
                    if (ag) setAgencyName(ag.name);
                }
            })
            .catch(() => {});
    }, [params.organizationId]);

    const isContracts = pathname.includes('/contracts');
    const isTeam = pathname.includes('/team');

    return (
        <div className="w-full relative space-y-6">
            <EntityHeader 
                title={agencyName}
                subtitle="Manage agency organization settings, upstream payout caps, and downline team."
            />

            <div className="border-b border-slate-200">
                <nav className="-mb-px flex space-x-8">
                    <Link
                        href={`/admin/agencies/${params.organizationId}/contracts`}
                        className={`${isContracts ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Contracts
                    </Link>
                    <Link
                        href={`/admin/agencies/${params.organizationId}/team`}
                        className={`${isTeam ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Team
                    </Link>
                </nav>
            </div>

            {children}
        </div>
    );
}
