'use client';

import React, { useEffect, useState } from 'react';
import { EntityHeader } from '@/components/ui/entity-header';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export default function AgencyAdminLayout({ children, params }: { children: React.ReactNode, params: { organizationId: string } }) {
    const pathname = usePathname();
    const [agencyName, setAgencyName] = useState('Agency Details');
    const [hasContracts, setHasContracts] = useState(true); // default true to avoid flicker
    const [hasOwner, setHasOwner] = useState(true);
    const [orgType, setOrgType] = useState('DOWNLINE_AGENCY');
    
    useEffect(() => {
        // Fetch agency name
        fetch(`/api/admin/agencies/${params.organizationId}`)
            .then(res => res.json())
            .then(data => {
                if (data.ok && data.agency) {
                    setAgencyName(data.agency.name);
                    setHasOwner(!!data.agency.owner_user_id);
                    setOrgType(data.agency.org_type);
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
    const isOverview = !isContracts && !isTeam;

    return (
        <div className="w-full relative space-y-6" data-testid="agency-admin-layout">
            {/* Back navigation */}
            <Link
                href="/admin/agencies"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 hover:text-slate-300 transition-colors -mb-2"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Agencies
            </Link>

            <EntityHeader 
                title={agencyName}
                subtitle="Manage agency organization settings, upstream payout caps, and downline team."
            />

            {!hasContracts && (
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4 flex items-center justify-between">
                    <p className="text-sm font-medium text-amber-300">
                        Next: Apply agency comp schedule
                    </p>
                    <Link href={`/admin/agencies/${params.organizationId}/contracts`} className="text-xs font-semibold bg-slate-800 border border-amber-500/30 text-amber-300 px-3 py-1.5 rounded-md hover:bg-amber-500/10 transition-colors">
                        Go to Agency Comp Schedule
                    </Link>
                </div>
            )}

            {hasContracts && !hasOwner && (
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 flex items-center justify-between">
                    <p className="text-sm font-medium text-blue-400">
                        Next: Invite the agency owner
                    </p>
                    <Link href={`/admin/agencies/${params.organizationId}`} className="text-xs font-semibold bg-slate-800 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md hover:bg-blue-500/10 transition-colors">
                        Go to Overview
                    </Link>
                </div>
            )}

            <div className="border-b border-slate-800">
                <nav className="-mb-px flex space-x-8">
                    <Link
                        href={`/admin/agencies/${params.organizationId}`}
                        className={`${isOverview ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-500 hover:border-slate-600 hover:text-slate-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        Overview
                    </Link>
                    <Link
                        href={`/admin/agencies/${params.organizationId}/contracts`}
                        className={`${isContracts ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-500 hover:border-slate-600 hover:text-slate-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        {orgType === 'MASTER_AGENCY' ? 'Direct Agent Comp' : 'Agency Comp Schedule'}
                    </Link>
                    <Link
                        href={`/admin/agencies/${params.organizationId}/team`}
                        className={`${isTeam ? 'border-blue-500 text-blue-400' : 'border-transparent text-slate-500 hover:border-slate-600 hover:text-slate-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors`}
                    >
                        {orgType === 'MASTER_AGENCY' ? 'Internal Team' : 'Agency Team'}
                    </Link>
                </nav>
            </div>

            {children}
        </div>
    );
}
