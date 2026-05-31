import React from 'react';
import { requireUser } from '@/lib/auth/require-user';
import { redirect } from 'next/navigation';
import { PersistencyService } from '@/lib/services/persistency.service';
import { PolicyPersistencyTimeline } from '@/components/persistency/PolicyPersistencyTimeline';
import Link from 'next/link';

export default async function PolicyPersistencyPage({ params }: { params: { id: string } }) {
    const user = await requireUser();
    
    // Page level guard
    const userRoleStr = (user.role || '').toUpperCase();
    const memRoleStr = ((user as any).membership_role || '').toUpperCase();
    
    if (!['ORG_OWNER', 'ORG_ADMIN', 'ORG_MANAGER'].includes(memRoleStr) && !['OWNER', 'MANAGER', 'ADMIN', 'OPS'].includes(userRoleStr)) redirect('/');
    

    let data;
    try {
        data = await PersistencyService.getPolicyPersistencyDetail(user, params.id);
    } catch (e) {
        redirect(`/agency/persistency`);
    }

    return (
        <div className="p-6 max-w-5xl mx-auto space-y-6">
            <div className="flex items-center gap-4">
                <Link href={`/agency/persistency`} className="text-sm text-slate-400 hover:text-slate-100 transition-colors">
                    ← Back to Persistency
                </Link>
            </div>
            <div>
                <h1 className="text-2xl font-bold text-slate-100">{data.policy.policy_number}</h1>
                <p className="text-sm text-slate-400 mt-1">
                    {data.policy.first_name} {data.policy.last_name} • {data.policy.carrier_name}
                </p>
            </div>
            
            <PolicyPersistencyTimeline 
                policyId={params.id}
                scope="agency"
            />
        </div>
    );
}