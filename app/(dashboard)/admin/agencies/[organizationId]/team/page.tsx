'use client';

import React, { useState, useEffect } from 'react';

export default function AgencyTeamAdminPage({ params }: { params: { organizationId: string } }) {
    const [orgType, setOrgType] = useState('DOWNLINE_AGENCY');
    
    useEffect(() => {
        fetch(`/api/admin/agencies`)
            .then(res => res.json())
            .then(data => {
                if (data.ok) {
                    const ag = data.agencies.find((a: any) => a.id === params.organizationId);
                    if (ag) setOrgType(ag.org_type);
                }
            })
            .catch(() => {});
    }, [params.organizationId]);

    return (
        <div className="w-full relative space-y-6">
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
                <div className="text-slate-400 mb-2">
                    <svg className="mx-auto h-12 w-12 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                    {orgType === 'MASTER_AGENCY' ? 'Internal Team Roster' : 'Agency Roster'}
                </h3>
                <p className="mt-1 text-sm text-slate-500">Cross-tenant roster management is currently view-only in this beta phase.</p>
                
                <div className="mt-6 flex justify-center">
                    <table className="w-full max-w-2xl text-sm text-left align-middle border-collapse border border-slate-200">
                        <thead className="bg-[#fafafb] border-b border-slate-200 text-slate-400 font-medium tracking-wide text-[12px]">
                            <tr>
                                <th className="px-6 py-3 whitespace-nowrap">Agent Name</th>
                                <th className="px-6 py-3 whitespace-nowrap">Role</th>
                                <th className="px-6 py-3 whitespace-nowrap text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            <tr>
                                <td colSpan={3} className="px-6 py-6 text-center text-slate-400 text-xs italic">
                                    {orgType === 'MASTER_AGENCY' ? 'No internal agents provisioned yet.' : 'No active agents provisioned in this downline yet.'}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
