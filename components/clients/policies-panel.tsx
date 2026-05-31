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
            <div className="w-full bg-slate-900 rounded-xl shadow-xl border border-slate-800 p-8 flex justify-center items-center">
                <LoadingSpinner size="md" />
            </div>
        );
    }

    const policies: PolicyDto[] = rawData?.data?.items || rawData?.data || [];

    return (
        <div className="w-full bg-slate-900 rounded-xl shadow-xl border border-slate-800 overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-800/50">
                <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-slate-100">Active Policies</h3>
                </div>
                <span className="text-xs font-semibold text-emerald-400 bg-emerald-100 px-2 py-0.5 rounded-full">{policies.length} IN FORCE</span>
            </div>

            <div className="divide-y divide-slate-800 flex-1">
                {policies.length === 0 ? (
                    <div className="p-4 bg-slate-800 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded bg-slate-900 border border-slate-800 flex items-center justify-center shadow-xl">
                                <FileText className="w-4 h-4 text-slate-400" />
                            </div>
                            <span className="text-sm font-semibold text-slate-600">No active policies found.</span>
                        </div>
                        <Link 
                            href={`/applications/new?clientId=${clientId}`} 
                            className="inline-flex items-center justify-center rounded-md bg-slate-900 border border-slate-700 px-3 py-1.5 text-xs font-bold text-brand-navy shadow-xl hover:bg-slate-800/40 transition-colors"
                        >
                            <FileText className="mr-1.5 h-3 w-3" />
                            Create Application
                        </Link>
                    </div>
                ) : (
                    policies.map((pol: PolicyDto) => (
                        <div key={pol.id} className="p-5 hover:bg-slate-800/40 transition-colors flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-slate-100 group-hover:text-blue-600 transition-colors">{pol.product_type?.replace('_', ' ') || 'Insurance Policy'}</h4>
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-200">
                                        <CheckCircle2 className="w-3 h-3" />
                                        {pol.status.replace('_', ' ')}
                                    </span>
                                </div>
                                <span className="text-xs font-medium text-slate-500">{pol.effective_date ? new Date(pol.effective_date).toLocaleDateString() : 'Pending Effective'}</span>
                            </div>
                            
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-1 bg-slate-800 rounded-lg p-3 border border-slate-800">
                                <div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Face Amount</div>
                                    <div className="text-sm font-semibold text-slate-300 mt-0.5">${Number(pol.face_amount || 0).toLocaleString()}</div>
                                </div>
                                <div className="border-l border-slate-800 pl-4">
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Monthly</div>
                                    <div className="text-sm font-bold text-emerald-400 mt-0.5">${Number(pol.monthly_premium || 0).toLocaleString()}</div>
                                </div>
                                <div className="border-l border-slate-800 pl-4">
                                    <div className="text-[10px] uppercase font-bold text-slate-400">Annual</div>
                                    <div className="text-sm font-semibold text-slate-500 mt-0.5">${Number(pol.annual_premium || 0).toLocaleString()}</div>
                                </div>
                                <div className="border-l border-slate-800 pl-4 flex items-center">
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
