'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ShieldAlert, FileText, CheckCircle2 } from 'lucide-react';
import { PolicyDto } from '@/lib/validators/policies';
import Link from 'next/link';

export function PoliciesPanel({ clientId }: { clientId: string }) {
    const { data: rawData, isLoading, isError } = useQuery({
        queryKey: ['policies', 'client', clientId],
        queryFn: () => apiClient<any>(`/api/policies?clientId=${clientId}&pageSize=10`)
    });

    if (isLoading) {
        return (
            <div className="w-full bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-col min-h-[200px] justify-center items-center">
                <LoadingSpinner size="md" />
            </div>
        );
    }

    const policies: PolicyDto[] = rawData?.data?.items || rawData?.data || rawData?.items || [];

    return (
        <div className="w-full bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-semibold text-slate-900">Active Policies</h3>
                </div>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">{policies.length} IN FORCE</span>
            </div>

            <div className="divide-y divide-slate-100 flex-1">
                {policies.length === 0 ? (
                    <div className="p-10 text-center flex flex-col items-center justify-center space-y-4 bg-slate-50/30">
                        <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center shadow-sm border border-slate-200 ring-1 ring-slate-100/50">
                            <FileText className="w-6 h-6 text-slate-400" />
                        </div>
                        <div>
                            <h4 className="text-base font-bold text-slate-900 tracking-tight">No Policies Found</h4>
                            <p className="text-sm text-slate-500 max-w-sm mx-auto mt-1">This client does not currently have any active or pending coverage attached to their profile.</p>
                        </div>
                        <div className="pt-2">
                            <Link 
                                href={`/applications/new?clientId=${clientId}`} 
                                className="inline-flex items-center justify-center rounded-md bg-brand-navy px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-slate transition-colors transform duration-200"
                            >
                                <FileText className="mr-2 h-4 w-4" />
                                Create Application
                            </Link>
                        </div>
                    </div>
                ) : (
                    policies.map((pol: PolicyDto) => (
                        <div key={pol.id} className="p-5 hover:bg-slate-50 transition-colors flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{pol.product_type?.replace('_', ' ') || 'Insurance Policy'}</h4>
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">
                                        <CheckCircle2 className="w-3 h-3" />
                                        {pol.status.replace('_', ' ')}
                                    </span>
                                </div>
                                <span className="text-xs font-medium text-slate-500">{pol.effective_date ? new Date(pol.effective_date).toLocaleDateString() : 'Pending Effective'}</span>
                            </div>
                            
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-1 bg-slate-50 rounded-lg p-3 border border-slate-100">
                                <div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Face Amount</div>
                                    <div className="text-sm font-semibold text-slate-700 mt-0.5">${Number(pol.face_amount || 0).toLocaleString()}</div>
                                </div>
                                <div className="border-l border-slate-200 pl-4">
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Monthly</div>
                                    <div className="text-sm font-bold text-emerald-600 mt-0.5">${Number(pol.monthly_premium || 0).toLocaleString()}</div>
                                </div>
                                <div className="border-l border-slate-200 pl-4">
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Annual</div>
                                    <div className="text-sm font-semibold text-slate-500 mt-0.5">${Number(pol.annual_premium || 0).toLocaleString()}</div>
                                </div>
                                <div className="border-l border-slate-200 pl-4 flex items-center">
                                    <Link href={`/policies`} className="text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors inline-flex items-center">
                                        View Details <span className="ml-1">&rarr;</span>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
