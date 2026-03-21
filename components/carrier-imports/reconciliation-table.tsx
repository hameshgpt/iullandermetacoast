'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Check, X, AlertCircle } from 'lucide-react';

interface ReconciliationTableProps {
    jobId: string;
    rows: any[];
}

export function ReconciliationTable({ jobId, rows }: ReconciliationTableProps) {
    const queryClient = useQueryClient();

    const processMutation = useMutation({
        mutationFn: () => apiClient<any>(`/api/carrier-imports/${jobId}/process`, {
            method: 'POST'
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: queryKeys.carrierImports.all });
        }
    });

    if (!rows || rows.length === 0) {
        return <div className="p-8 text-center text-slate-500 border border-slate-200 rounded-md bg-white">No rows successfully parsed.</div>;
    }

    const pendingCount = rows.filter(r => r.status === 'PENDING').length;
    const errorCount = rows.filter(r => r.status === 'ERROR').length;
    const processLocked = pendingCount === 0 || errorCount > 0;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
                <div className="flex items-center gap-6">
                    <div className="flex flex-col">
                        <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Total Rows</span>
                        <span className="text-lg font-bold text-slate-900">{rows.length}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Matched</span>
                        <span className="text-lg font-bold text-emerald-600">{rows.filter(r => r.action_type !== 'UNMATCHED').length}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Pending Action</span>
                        <span className="text-lg font-bold text-amber-600">{pendingCount}</span>
                    </div>
                </div>
                
                <button
                    onClick={() => processMutation.mutate()}
                    disabled={processMutation.isPending || processLocked}
                    className="inline-flex items-center justify-center rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                >
                    {processMutation.isPending && <LoadingSpinner size="sm" className="mr-2 text-white" />}
                    Commit Checked Matches
                </button>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Raw Input Data</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Match Engine Rule</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-100">
                        {rows.map((row) => (
                            <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-4 py-3 whitespace-nowrap">
                                    <div className="flex items-center">
                                        {row.status === 'PROCESSED' ? <Check className="h-5 w-5 text-emerald-500 mr-1.5" /> : 
                                         row.status === 'ERROR' ? <X className="h-5 w-5 text-red-500 mr-1.5" /> : 
                                         <AlertCircle className="h-5 w-5 text-amber-500 mr-1.5" />}
                                        <span className={`text-xs font-bold uppercase tracking-wider ${
                                            row.status === 'PROCESSED' ? 'text-emerald-700' :
                                            row.status === 'ERROR' ? 'text-red-700' : 'text-amber-700'
                                        }`}>
                                            {row.status}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex flex-col">
                                        <span className="text-xs text-slate-900 font-mono bg-slate-100 p-1 rounded whitespace-pre-wrap">
                                            {JSON.stringify(row.raw_payload)}
                                        </span>
                                    </div>
                                </td>
                                <td className="px-4 py-3">
                                    {row.target_entity_id ? (
                                        <div className="flex flex-col">
                                            <span className="text-xs text-slate-500 uppercase">{row.action_type.replace(/_/g, ' ')}</span>
                                            <span className="text-sm font-semibold text-blue-700">{row.target_entity_id}</span>
                                        </div>
                                    ) : (
                                        <span className="text-xs text-red-500 font-semibold italic">Unmatched Orphan Row</span>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
