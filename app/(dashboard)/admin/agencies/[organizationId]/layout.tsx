'use client';

import React, { useEffect, useState } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function AgencyAdminLayout({ children, params }: { children: React.ReactNode, params: { organizationId: string } }) {
    const pathname = usePathname();
    const [agencyName, setAgencyName] = useState('Agency Details');
    const [hasContracts, setHasContracts] = useState(true); // default true to avoid flicker
    const [hasOwner, setHasOwner] = useState(true);
    const [orgType, setOrgType] = useState('DOWNLINE_AGENCY');
    
    useEffect(() => {
        // Fetch agency name
        fetch('/api/admin/agencies')
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    const ag = data.agencies.find((a: any) => a.id === params.organizationId);
                    if (ag) {
                        setAgencyName(ag.name);
                        setHasOwner(!!ag.owner_user_id);
                        setOrgType(ag.org_type);
                    }
                }
            })
            .catch(() => {});

        // Fetch contracts to see if they need to set a cap
        fetch(`/api/admin/agencies/${params.organizationId}/contracts`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    setHasContracts(data.contracts && data.contracts.length > 0);
                }
            })
            .catch(() => {});
            
        // Double check owner from users
        fetch(`/api/admin/users?organization_id=${params.organizationId}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok && data.users) {
                    setHasOwner(data.users.length > 0);
                }
            })
            .catch(() => {});
            
    }, [params.organizationId]);

    const isContracts = pathname.includes('/contracts');
    const isTeam = pathname.includes('/team');

    return (
        <div className="w-full relative space-y-6" data-testid="agency-admin-layout">
            <EntityHeader 
                title={agencyName}
                subtitle="Manage agency organization settings, upstream payout caps, and downline team."
            />

            {!hasContracts && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-center justify-between">
                    <p className="text-sm font-medium text-amber-800">
                        Next: Apply agency comp schedule
                    </p>
                    <Link href={`/admin/agencies/${params.organizationId}/contracts`} className="text-xs font-semibold bg-white border border-amber-200 text-amber-800 px-3 py-1.5 rounded-md hover:bg-amber-100 transition-colors">
                        Go to Agency Comp Schedule
                    </Link>
                </div>
            )}

            {hasContracts && !hasOwner && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between">
                    <p className="text-sm font-medium text-blue-800">
                        Next: Invite the agency owner
                    </p>
                    <Link href={`/admin/agencies/${params.organizationId}/team`} className="text-xs font-semibold bg-white border border-blue-200 text-blue-800 px-3 py-1.5 rounded-md hover:bg-blue-100 transition-colors">
                        Go to Team
                    </Link>
                </div>
            )}

            <div className="border-b border-slate-200">
                <nav className="-mb-px flex space-x-8">
                    <Link
                        href={`/admin/agencies/${params.organizationId}`}
                        className={`${pathname === `/admin/agencies/${params.organizationId}` ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Overview
                    </Link>
                    <Link
                        href={`/admin/agencies/${params.organizationId}/contracts`}
                        className={`${isContracts ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        {orgType === 'MASTER_AGENCY' ? 'Direct Agent Comp' : 'Agency Comp Schedule'}
                    </Link>
                    <Link
                        href={`/admin/agencies/${params.organizationId}/team`}
                        className={`${isTeam ? 'border-brand-navy text-brand-navy' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        {orgType === 'MASTER_AGENCY' ? 'Internal Team' : 'Agency Team'}
                    </Link>
                </nav>
            </div>

            {children}
        </div>
    );
}
